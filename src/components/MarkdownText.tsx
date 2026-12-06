import { Lexer, Token, Tokens } from 'marked';
import { memo, ReactNode, useMemo } from 'react';
import { Platform, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { normalizePhone } from '../device/phone';
import { makeStyles } from '../ui/theme';

type Props = {
  text: string;
  /** Base text style (color, size, line height); markdown styles are layered on top. */
  style: TextStyle;
  /** Called for http(s) links; other schemes are shown as plain text. */
  onOpenLink: (url: string) => void;
  /** A long press on an http(s) link: its menu (open in new tab, copy…). */
  onLinkMenu?: (url: string, text: string) => void;
  /** Called for tel: links holding a plain phone number (normalised); without it they are plain text. */
  onCall?: (number: string) => void;
  dark?: boolean;
  /** Text can be selected (the default); the chat turns it on per answer from its long-press menu. */
  selectable?: boolean;
  /**
   * On a Mac (UI-108): blocks of text are read-only text views, so the mouse selects any part of them and ⌘C copies
   * it. React Native's own selectable Text only offers "Copy" for the whole block. A block with a link stays a Text:
   * a link inside a text view could not be clicked.
   */
  mouseSelect?: boolean;
};

/** A link (or a phone number) somewhere inside: the block has something to click. */
function hasLink(token: Token): boolean {
  if (token.type === 'link' || token.type === 'image') return true;
  const inner = (token as { tokens?: Token[] }).tokens;
  return !!inner && inner.some(hasLink);
}

/** One block of text: a Text, or on a Mac a read-only text view the mouse can select from. */
function Block({
  mouse,
  style,
  selectable,
  children,
}: {
  mouse: boolean;
  style: StyleProp<TextStyle>;
  selectable: boolean;
  children: ReactNode;
}) {
  if (mouse)
    return (
      <TextInput editable={false} multiline scrollEnabled={false} style={[style, MOUSE_TEXT]}>
        {children}
      </TextInput>
    );
  return (
    <Text style={style} selectable={selectable}>
      {children}
    </Text>
  );
}
const MOUSE_TEXT = { padding: 0 } as const;

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/** Resolves the HTML entities marked leaves in text ("&amp;", "&#39;"). */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

export const isWebUrl = (url: string) => /^https?:\/\//i.test(url);

/** The number of a tel: link, normalised like offer_call's; null for anything that isn't one plain number. */
function telNumber(href: string): string | null {
  if (!/^tel:/i.test(href)) return null;
  let raw: string;
  try {
    raw = decodeURIComponent(href.slice(4));
  } catch {
    return null;
  }
  const phone = normalizePhone(raw);
  return phone.ok ? phone.number : null;
}

/** Whether the markdown has a table (a header row followed by a |---| separator row). */
export function hasTable(text: string): boolean {
  return /^\s*\|?.*\|.*\n\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/m.test(text);
}

/** Rough column width for tables, from the longest cell (tables scroll sideways when wide). */
export function columnWidths(table: { header: { text: string }[]; rows: { text: string }[][] }): number[] {
  return table.header.map((cell, col) => {
    const longest = Math.max(cell.text.length, ...table.rows.map((row) => row[col]?.text.length ?? 0));
    return Math.min(220, Math.max(64, longest * 7.5 + 20));
  });
}

/** Renders the assistant's markdown with native components: selectable text, tappable links. */
export const MarkdownText = memo(function MarkdownText({
  text,
  style,
  onOpenLink,
  onLinkMenu,
  onCall,
  dark,
  selectable = true,
  mouseSelect = false,
}: Props) {
  const styles = useStyles();
  const d = dark ? darkStyles : null;
  const tokens = useMemo(() => Lexer.lex(text), [text]);
  const inline = (items: Token[] | undefined, key: string): ReactNode[] =>
    (items ?? []).map((token, i) => renderInline(token, `${key}.${i}`));

  function renderInline(token: Token, key: string): ReactNode {
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        return t.tokens ? <Text key={key}>{inline(t.tokens, key)}</Text> : decodeEntities(t.text);
      }
      case 'escape':
        return decodeEntities((token as Tokens.Escape).text);
      case 'strong':
        return (
          <Text key={key} style={styles.bold}>
            {inline((token as Tokens.Strong).tokens, key)}
          </Text>
        );
      case 'em':
        return (
          <Text key={key} style={styles.italic}>
            {inline((token as Tokens.Em).tokens, key)}
          </Text>
        );
      case 'del':
        return (
          <Text key={key} style={styles.strike}>
            {inline((token as Tokens.Del).tokens, key)}
          </Text>
        );
      case 'codespan':
        return (
          <Text key={key} style={[styles.codespan, d?.code]}>
            {decodeEntities((token as Tokens.Codespan).text)}
          </Text>
        );
      case 'br':
        return '\n';
      case 'link':
      case 'image': {
        const link = token as Tokens.Link | Tokens.Image;
        const label = link.type === 'image' ? decodeEntities(link.text) || link.href : inline(link.tokens, key);
        const phone = link.type === 'link' && onCall ? telNumber(link.href) : null;
        if (phone && onCall)
          return (
            <Text key={key} style={styles.link} onPress={() => onCall(phone)} accessibilityRole="link">
              {label}
            </Text>
          );
        if (!isWebUrl(link.href)) return <Text key={key}>{label}</Text>;
        return (
          <Text
            key={key}
            style={styles.link}
            onPress={() => onOpenLink(link.href)}
            onLongPress={onLinkMenu ? () => onLinkMenu(link.href, decodeEntities(link.text)) : undefined}
            accessibilityRole="link"
          >
            {label}
          </Text>
        );
      }
      case 'checkbox':
        return (token as Tokens.Checkbox).checked ? '☑ ' : '☐ ';
      case 'html':
        // Raw HTML tags are not rendered; the text around them still is.
        return null;
      default:
        return 'text' in token && typeof token.text === 'string' ? decodeEntities(token.text) : null;
    }
  }

  function renderBlock(token: Token, key: string): ReactNode {
    switch (token.type) {
      case 'space':
        return null;
      case 'paragraph':
      case 'text': {
        const t = token as Tokens.Paragraph | Tokens.Text;
        return (
          <Block key={key} mouse={mouseSelect && !hasLink(t)} style={style} selectable={selectable}>
            {t.tokens ? inline(t.tokens, key) : decodeEntities(t.text)}
          </Block>
        );
      }
      case 'heading': {
        const h = token as Tokens.Heading;
        return (
          <Block
            key={key}
            mouse={mouseSelect && !hasLink(h)}
            style={[style, styles.heading, h.depth <= 2 && styles.headingLarge]}
            selectable={selectable}
          >
            {inline(h.tokens, key)}
          </Block>
        );
      }
      case 'list': {
        const list = token as Tokens.List;
        const start = typeof list.start === 'number' ? list.start : 1;
        return (
          <View key={key} style={styles.list}>
            {list.items.map((item, i) => (
              <View key={`${key}.${i}`} style={styles.listItem}>
                <Text style={[style, styles.marker]}>
                  {item.task ? (item.checked ? '☑' : '☐') : list.ordered ? `${start + i}.` : '•'}
                </Text>
                <View style={styles.listBody}>{blocks(item.tokens, `${key}.${i}`)}</View>
              </View>
            ))}
          </View>
        );
      }
      case 'code':
        return (
          <ScrollView
            key={key}
            horizontal
            style={[styles.codeBlock, d?.code]}
            contentContainerStyle={styles.codeContent}
          >
            <Block mouse={mouseSelect} style={[styles.codeText, d?.codeText]} selectable={selectable}>
              {(token as Tokens.Code).text}
            </Block>
          </ScrollView>
        );
      case 'blockquote':
        return (
          <View key={key} style={[styles.quote, d?.border]}>
            {blocks((token as Tokens.Blockquote).tokens, key)}
          </View>
        );
      case 'hr':
        return <View key={key} style={styles.hr} />;
      case 'table': {
        const table = token as Tokens.Table;
        const widths = columnWidths(table);
        const row = (cells: Tokens.TableCell[], rowKey: string, header: boolean) => (
          <View key={rowKey} style={[styles.tableRow, d?.border, header && (d?.tableHeader ?? styles.tableHeader)]}>
            {cells.map((cell, col) => (
              <Text
                key={`${rowKey}.${col}`}
                // Estimated widths are the minimum; spare room is shared out so the table fills the bubble.
                style={[
                  style,
                  styles.cell,
                  { minWidth: widths[col], flexGrow: widths[col], flexBasis: widths[col] },
                  header && styles.bold,
                ]}
                selectable={selectable}
              >
                {inline(cell.tokens, `${rowKey}.${col}`)}
              </Text>
            ))}
          </View>
        );
        return (
          <ScrollView
            key={key}
            horizontal
            style={[styles.table, d?.border]}
            contentContainerStyle={styles.tableContent}
          >
            <View style={styles.tableBody}>
              {row(table.header, `${key}.h`, true)}
              {table.rows.map((cells, i) => row(cells, `${key}.${i}`, false))}
            </View>
          </ScrollView>
        );
      }
      case 'html':
      case 'checkbox':
        return null;
      default:
        return 'text' in token && typeof token.text === 'string' ? (
          <Text key={key} style={style} selectable={selectable}>
            {decodeEntities(token.text)}
          </Text>
        ) : null;
    }
  }

  function blocks(items: Token[], key: string): ReactNode[] {
    return items.map((token, i) => renderBlock(token, `${key}.${i}`));
  }

  return <View style={styles.root}>{blocks(tokens, 'b')}</View>;
});

const useStyles = makeStyles((c) => ({
  root: { gap: 6 },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through' },
  codespan: { fontFamily: MONO, fontSize: 13, backgroundColor: c.pressed },
  link: { color: c.tintText, textDecorationLine: 'underline' },
  heading: { fontWeight: '700', marginTop: 4 },
  headingLarge: { fontSize: 17 },
  list: { gap: 3 },
  listItem: { flexDirection: 'row', gap: 6 },
  marker: { minWidth: 16 },
  listBody: { flex: 1, gap: 4 },
  codeBlock: { backgroundColor: c.pressed, borderRadius: 8 },
  codeContent: { padding: 10 },
  codeText: { fontFamily: MONO, fontSize: 12.5, color: c.text },
  quote: { borderLeftWidth: 3, borderLeftColor: c.separator, paddingLeft: 10, gap: 4 },
  hr: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 4 },
  // flexGrow 0: a horizontal ScrollView grows by default, which left a gap under tables on Android.
  table: { flexGrow: 0, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  tableContent: { flexGrow: 1 },
  tableBody: { flexGrow: 1 },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator },
  tableHeader: { backgroundColor: c.chrome },
  cell: { paddingHorizontal: 8, paddingVertical: 6, fontSize: 13, lineHeight: 18 },
}));

const darkStyles = StyleSheet.create({
  code: { backgroundColor: '#35343e' },
  codeText: { color: '#e6e5ea' },
  border: { borderColor: '#42414d', borderBottomColor: '#3a3944', borderLeftColor: '#42414d' },
  tableHeader: { backgroundColor: '#2b2a33' },
});

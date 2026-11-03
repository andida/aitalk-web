export type SuggestedReplies = {
  hint: string;
  primary: string;
  formal: string;
  interesting: string;
  visibleText: string;
};

const LABEL =
  /(?:^|\n)\s*(?:Hint|Coach hint|提示|教练提示|You can say|你可以这样说|Sample reply)\s*[:：]/i;

export function readSuggestedReplies(
  content: string,
  raw?: unknown
): SuggestedReplies {
  const text = content.trim();
  const record =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const replies =
    record.suggested_replies && typeof record.suggested_replies === 'object'
      ? (record.suggested_replies as Record<string, unknown>)
      : {};
  const parsed = parseLabeledPrompt(text);
  const hint = readText(record.coach_hint) || parsed.hint;
  const primary =
    readText(replies.primary) || readText(record.sample_reply) || parsed.sample;
  const formal = distinct(readText(replies.formal), [primary]);
  const interesting = distinct(readText(replies.interesting), [primary, formal]);

  return alignSuggestedReplies({
    hint,
    primary,
    formal,
    interesting,
    visibleText: parsed.visible || text,
  });
}

export function alignSuggestedReplies(value: SuggestedReplies): SuggestedReplies {
  const question = value.visibleText.trim();
  if (!question) return value;

  let hint = value.hint;
  let primary = value.primary;
  let formal = value.formal;
  let interesting = value.interesting;

  if (/自由练习|继续自由|free practice|improve it after you speak/i.test(hint)) {
    hint = 'Answer the teacher in one short sentence that matches the question.';
  }

  if (
    !primary ||
    (primary.endsWith('?') && question.endsWith('?')) ||
    /^what games do you play/i.test(primary)
  ) {
    if (/talk about|discuss|chat about/i.test(question)) {
      primary = "I'd like to talk about my hobbies.";
      formal = 'I would like to talk about my hobbies.';
      interesting = "I'd love to talk about movies I've watched recently.";
    } else if (/favorite|favourite/i.test(question)) {
      primary = 'My favorite is reading mystery books.';
      formal = 'My favourite is reading mystery books.';
      interesting = 'I really love hiking on weekends.';
    } else if (/hobb/i.test(question)) {
      primary = 'I enjoy reading and playing soccer.';
      formal = 'I enjoy reading books and playing soccer outside.';
      interesting = 'I love baking cookies and riding my bike.';
    } else {
      primary = 'That is a good question. Let me think for a moment.';
      formal = primary;
      interesting = 'Good point. I would say it depends on the situation.';
    }
  } else {
    if (!formal) formal = primary.replace(/^I'm/, 'I am');
    if (!interesting) interesting = `${primary} What about you?`;
  }

  return { ...value, hint, primary, formal, interesting };
}

export function hasSuggestedReply(value: SuggestedReplies) {
  return Boolean(value.primary || value.formal || value.interesting);
}

function parseLabeledPrompt(text: string) {
  if (!text || !LABEL.test(text)) {
    return { visible: text, hint: '', sample: '' };
  }
  const visible = text.split(LABEL)[0]?.trim() || text;
  const hintMatch =
    text.match(
      /(?:^|\n)\s*(?:Hint|Coach hint|提示|教练提示)\s*[:：]\s*([\s\S]*?)(?=\n\s*(?:You can say|你可以这样说|Sample reply)\s*[:：]|$)/i
    )?.[1] || '';
  const sample =
    text
      .match(
        /(?:^|\n)\s*(?:You can say|你可以这样说|Sample reply)\s*[:：]\s*([\s\S]+)$/i
      )?.[1]
      ?.trim()
      .split('\n')[0]
      ?.trim() || '';
  return { visible, hint: hintMatch.trim(), sample };
}

function readText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function distinct(value: string, existing: string[]) {
  if (!value || existing.includes(value)) return '';
  return value;
}

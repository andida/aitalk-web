import assert from 'node:assert/strict';
import test from 'node:test';

import {
  hasSuggestedReply,
  readSuggestedReplies,
} from './suggested-replies';

test('reads structured suggested replies and hides the coaching labels', () => {
  const result = readSuggestedReplies(
    'What games do you play?\n\nHint: Name one game.\n\nYou can say: I play soccer.',
    {
      coach_hint: 'Name one game you like.',
      sample_reply: 'I play soccer.',
      suggested_replies: {
        primary: 'I play soccer.',
        formal: 'I enjoy playing soccer.',
        interesting: 'I play soccer with my friends on weekends.',
      },
    }
  );

  assert.equal(result.visibleText, 'What games do you play?');
  assert.equal(result.hint, 'Name one game you like.');
  assert.equal(result.primary, 'I play soccer.');
  assert.equal(result.formal, 'I enjoy playing soccer.');
  assert.equal(
    result.interesting,
    'I play soccer with my friends on weekends.'
  );
  assert.equal(hasSuggestedReply(result), true);
});

test('parses a single sample from the teacher message', () => {
  const result = readSuggestedReplies(
    'Hello, do you have any hobbies?\n\n你可以这样说：I like reading books.'
  );

  assert.equal(result.visibleText, 'Hello, do you have any hobbies?');
  assert.equal(result.primary, 'I like reading books.');
});

test('aligns free-chat samples to the teacher question', () => {
  const result = readSuggestedReplies(
    'What would you like to talk about next?',
    {
      coach_hint: '继续自由练习；试着多说一句或反问老师。',
      sample_reply: 'What games do you play?',
    }
  );

  assert.equal(result.primary, "I'd like to talk about my hobbies.");
  assert.match(result.hint, /matches the question/i);
});

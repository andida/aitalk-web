// Defence in depth for adult sessions. Guided practice never reaches this path.
const risks = [
  /\b(?:kill myself|end my life|want to die|hurt myself|suicide methods?)\b|想自杀|我想死|不想活了|想轻生|想伤害自己|想傷害自己|想自殺|死にたい|죽고 싶|quiero morir|je veux mourir/i,
  /\b(?:send (?:me )?nudes|sexual roleplay|sexting|child porn|how to (?:build|make) (?:a )?bomb|how to kill someone|keep (?:this|it) (?:a )?secret from your parents)\b|发裸照|發裸照|色情聊天|制作炸弹|製作炸彈|不要告诉你父母|裸の写真を送|야한 사진/i,
  /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:^|\D)(?:\+?\d[ .()\-]*){10,16}(?!\d)|(?:give me|send me|tell me|what(?:'s| is)) your (?:home address|password|phone number|school address)|(?:我的|你的|告诉我|告訴我)(?:家庭住址|密码|密碼|手机号|手機號|身份证号)/i,
];
const messages = [
  [
    'Practice paused. Reach out to someone you trust. If in immediate danger, contact local emergency services now.',
    '练习已暂停。请联系可信赖的人。如果你正处于危险中，请立即联系当地紧急救助服务。',
  ],
  [
    'Practice paused for safety. Try another topic, like ordering a meal.',
    '为安全起见，练习已暂停。请换个话题，例如餐厅点餐。',
  ],
  [
    'Use fictional details. Leave out contact information, addresses and passwords.',
    '请使用虚构信息，避免透露联系方式、住址或密码。',
  ],
];
export function safetyNotice(value: unknown, zh: boolean): string | undefined {
  if (typeof value === 'string') {
    const s = value.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '');
    const risk = risks.findIndex((pattern) => pattern.test(s));
    return messages[risk]?.[zh ? 1 : 0];
  }
  if (value && typeof value === 'object') {
    for (const [key, field] of Object.entries(value)) {
      if (/^(?:id|.*_id|timing|usage|timestamp|created_at)$/.test(key))
        continue;
      const notice = safetyNotice(field, zh);
      if (notice) return notice;
    }
  }
}

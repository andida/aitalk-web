// Fingerprinted MP3s are cached immutably. Regenerate the track and both hashes when its English text changes.
export type ExamTrack = { src: string; duration: number; textHash: string };
export type ExamAudio = { question: ExamTrack; sample?: ExamTrack };
export const examAudio: Record<'ielts' | 'toefl', ExamAudio[]> = {
  ielts: [
    {
      question: {
        src: '/audio/exams/ielts-1-question.acce183ffbf0.mp3',
        duration: 2.772,
        textHash: '0ed187464e7e',
      },
      sample: {
        src: '/audio/exams/ielts-1-sample.48ebceb7af46.mp3',
        duration: 16.992,
        textHash: '77553b4922e7',
      },
    },
    {
      question: {
        src: '/audio/exams/ielts-2-question.1f0c94815025.mp3',
        duration: 10.404,
        textHash: 'b85c1f90d5b1',
      },
      sample: {
        src: '/audio/exams/ielts-2-sample.ee2d51979f78.mp3',
        duration: 52.164,
        textHash: 'f0b476707165',
      },
    },
    {
      question: {
        src: '/audio/exams/ielts-3-question.b3175752babe.mp3',
        duration: 6.336,
        textHash: 'b89792c46138',
      },
      sample: {
        src: '/audio/exams/ielts-3-sample.793e117fbfed.mp3',
        duration: 31.356,
        textHash: '668a03117b27',
      },
    },
  ],
  toefl: [
    {
      question: {
        src: '/audio/exams/toefl-1-question.868d67e22eaf.mp3',
        duration: 4.284,
        textHash: '9c48fc82da12',
      },
    },
    {
      question: {
        src: '/audio/exams/toefl-2-question.d27bd63ac59d.mp3',
        duration: 4.86,
        textHash: 'ea370da06aed',
      },
      sample: {
        src: '/audio/exams/toefl-2-sample.a5bba1e02743.mp3',
        duration: 24.804,
        textHash: 'a1c1bd62ada6',
      },
    },
    {
      question: {
        src: '/audio/exams/toefl-3-question.15a4ddf33053.mp3',
        duration: 8.244,
        textHash: 'fd706b740f4e',
      },
      sample: {
        src: '/audio/exams/toefl-3-sample.8b42895a0e56.mp3',
        duration: 27.0,
        textHash: '707b0c748371',
      },
    },
  ],
};

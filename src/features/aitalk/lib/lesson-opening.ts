import type { LessonListDetail, PracticeMessage, PracticeMode } from '../types';

// The server sends only the matching pair, never the whole curriculum.
// Match stable lesson keys, not translated titles, sort order or user goals.
type Opening = [
  question: string,
  primary: string,
  formal?: string,
  interesting?: string,
];
const openings: Record<string, Record<string, Opening>> = {
  l1_u01_l01_greetings_and_names: {
    english: [
      "Hi! What's your name?",
      "Hi, I'm Alex. Nice to meet you!",
      "Hello, my name is Alex. It's a pleasure to meet you.",
      "I'm Alex, but everyone calls me Lex.",
    ],
    french: [
      'Bonjour ! Comment tu t’appelles ?',
      'Bonjour, je m’appelle Alex. Et toi ?',
      'Bonjour, je m’appelle Alex. Et vous ?',
      'Salut ! Moi, c’est Alex. Mes amis m’appellent Al.',
    ],
    chinese: ['你好！你叫什么名字？', '你好，我叫小林。你呢？'],
    cantonese: ['你好！你叫咩名呀？', '你好，我叫阿林。你呢？'],
    japanese: [
      'こんにちは。お名前は何ですか？',
      'こんにちは。アレックスです。よろしくお願いします。',
    ],
    korean: [
      '안녕하세요! 이름이 뭐예요?',
      '안녕하세요. 저는 민수예요. 반가워요.',
    ],
    german: ['Hallo! Wie heißt du?', 'Hallo, ich heiße Alex. Und du?'],
    italian: ['Ciao! Come ti chiami?', 'Ciao, mi chiamo Alex. E tu?'],
    spanish: ['¡Hola! ¿Cómo te llamas?', 'Hola, me llamo Alex. ¿Y tú?'],
    vietnamese: [
      'Xin chào! Bạn tên là gì?',
      'Chào bạn, mình tên là Minh. Còn bạn?',
    ],
  },
  l1_u01_l02_introducing_yourself: {
    english: ['Hello! Where are you from?', "I'm from Toronto. How about you?"],
    french: ['Salut ! Tu viens d’où ?', 'Je viens de Lyon. Et toi ?'],
    chinese: ['你是哪里人？', '我来自上海。'],
    cantonese: ['你係邊度人呀？', '我係香港人。'],
    japanese: ['ご出身はどちらですか？', '東京出身です。'],
    korean: ['어디에서 오셨어요?', '서울에서 왔어요.'],
    german: ['Woher kommst du?', 'Ich komme aus Berlin.'],
    italian: ['Di dove sei?', 'Sono di Roma.'],
    spanish: ['¿De dónde eres?', 'Soy de Madrid.'],
    vietnamese: ['Bạn đến từ đâu?', 'Mình đến từ Hà Nội.'],
  },
  l1_u01_l03_polite_words: {
    english: [
      "Here's your coffee. Would you like some milk?",
      'Yes, please. Thank you!',
    ],
    french: [
      'Voilà votre café. Vous voulez du lait ?',
      'Oui, s’il vous plaît. Merci !',
    ],
  },
  l1_u01_l04_asking_simple_questions: {
    english: [
      'Hi! What would you like to know about me?',
      'Where do you live?',
    ],
    french: [
      'Bonjour ! Qu’est-ce que tu veux savoir sur moi ?',
      'Tu habites où ?',
    ],
  },
  l1_u01_l05_ending_a_short_chat: {
    english: [
      'I have to go now. It was nice talking to you!',
      'Nice talking to you too. See you soon!',
    ],
    french: ['Je dois partir. À bientôt !', 'Au revoir, à la prochaine !'],
  },
  l1_u02_l01_morning_routine: {
    english: [
      'What do you do when you wake up?',
      'I drink water and brush my teeth.',
    ],
    french: [
      'Que fais-tu le matin au réveil ?',
      'Je bois de l’eau et je me brosse les dents.',
    ],
  },
  l1_u02_l02_talking_about_family: {
    english: ['Who do you live with?', 'I live with my parents and my sister.'],
    french: ['Tu habites avec qui ?', 'J’habite avec mes parents et ma sœur.'],
  },
  l1_u02_l03_food_and_drinks: {
    english: [
      'What would you like for lunch?',
      "I'd like a sandwich and some tea.",
    ],
    french: [
      'Que veux-tu manger à midi ?',
      'Je voudrais un sandwich et un thé.',
    ],
  },
  l1_u02_l04_numbers_and_prices: {
    english: [
      'These apples are two dollars each. How many would you like?',
      "Three, please. That's six dollars, right?",
    ],
    french: [
      'Les pommes coûtent deux euros le kilo. Vous en voulez combien ?',
      'Deux kilos, s’il vous plaît. Ça fait quatre euros ?',
    ],
  },
  l1_u02_l05_simple_likes_and_dislikes: {
    english: ['Do you like coffee?', 'No, I prefer tea.'],
    french: ['Tu aimes le café ?', 'Non, je préfère le thé.'],
  },
  l1_u03_l01_asking_for_directions: {
    english: [
      'You look a little lost. Where are you going?',
      'Excuse me, how do I get to the station?',
    ],
    french: [
      'Vous cherchez quelque chose ?',
      'Oui, comment aller à la gare, s’il vous plaît ?',
    ],
  },
  l1_u03_l02_at_a_cafe: {
    english: ['Hi! What can I get you today?', 'A small coffee, please.'],
    french: ['Bonjour ! Vous désirez ?', 'Un café, s’il vous plaît.'],
  },
  l1_u03_l03_checking_understanding: {
    english: [
      "Let's meet at the north gate at nine.",
      'Did you say the north gate?',
    ],
    french: [
      'On se retrouve à neuf heures devant la gare.',
      'Tu as bien dit devant la gare ?',
    ],
  },
  l1_u03_l04_requesting_repetition: {
    english: [
      'My phone number is 555 0138.',
      'Sorry, could you repeat that slowly?',
    ],
    french: [
      'Le rendez-vous est à dix-sept heures trente.',
      'Pardon, tu peux répéter plus lentement ?',
    ],
  },
  l1_u03_l05_basic_phone_phrases: {
    english: [
      "Hello, this is Sam speaking. Who's calling?",
      "Hi Sam, it's Alex.",
    ],
    french: ['Allô, qui est à l’appareil ?', 'Salut, c’est Alex.'],
  },
  l1_u04_l01_small_talk_starters: {
    english: [
      'Hi! Is this your first time here?',
      'Yes, it is. How about you?',
    ],
    french: [
      'Salut ! Tu viens souvent ici ?',
      'Non, c’est la première fois. Et toi ?',
    ],
  },
  l1_u04_l02_weather_and_mood: {
    english: ['How do you feel on rainy days?', 'I feel a bit sleepy.'],
    french: ['Comment tu te sens quand il pleut ?', 'J’ai un peu sommeil.'],
  },
  l1_u04_l03_making_a_simple_plan: {
    english: ['When can we meet this week?', "Let's meet on Saturday morning."],
    french: [
      'Quand est-ce qu’on peut se voir ?',
      'On peut se voir samedi matin.',
    ],
  },
  l1_u04_l04_inviting_someone: {
    english: [
      "I'm free tonight. What do you have in mind?",
      'Would you like to see a movie?',
    ],
    french: [
      'Je suis libre ce soir. Tu as une idée ?',
      'Tu veux aller au cinéma avec moi ?',
    ],
  },
  l1_u04_l05_review_conversation: {
    english: ["Hi! I'm new here. What's your name?", "Hi, I'm Alex. Welcome!"],
    french: [
      'Bonjour ! Tu es du quartier ?',
      'Oui, j’habite ici. Je m’appelle Alex.',
    ],
  },
  l2_u01_l01_shopping_for_essentials: {
    english: [
      'Hi! What can I help you find today?',
      "I'm looking for some toothpaste.",
      'Could you please show me where the toothpaste is?',
      "I'm packing for a trip. Do you have travel-size toothpaste?",
    ],
    french: [
      'Bonjour ! Vous cherchez quelque chose ?',
      'Oui, je cherche du dentifrice.',
      'Pourriez-vous m’indiquer où se trouve le dentifrice ?',
      'Je pars en voyage. Vous avez du dentifrice en petit format ?',
    ],
    chinese: ['您好，想买点什么？', '我想买一支牙膏。'],
    cantonese: ['你好，想買啲咩呀？', '我想買支牙膏。'],
    japanese: [
      'いらっしゃいませ。何をお探しですか？',
      '歯磨き粉を探しています。',
    ],
    korean: ['어서 오세요. 무엇을 찾으세요?', '치약을 찾고 있어요.'],
    german: ['Guten Tag! Was suchen Sie?', 'Ich suche Zahnpasta.'],
    italian: ['Buongiorno! Cosa cerca?', 'Cerco del dentifricio.'],
    spanish: ['¡Buenos días! ¿Qué busca?', 'Busco pasta de dientes.'],
    vietnamese: [
      'Chào bạn! Bạn muốn mua gì?',
      'Mình muốn mua một tuýp kem đánh răng.',
    ],
  },
  l2_u01_l02_booking_a_table: {
    english: [
      'Good evening! How can I help you?',
      "I'd like to book a table for two.",
      'Could I reserve a table for two at seven, please?',
      "I'd love a table for two by the window.",
    ],
    french: [
      'Bonsoir, restaurant du Parc, je vous écoute.',
      'Je voudrais réserver une table pour deux.',
      'Serait-il possible de réserver une table pour deux à dix-neuf heures ?',
      'J’aimerais une table pour deux près de la fenêtre.',
    ],
    chinese: ['您好，这里是公园餐厅。有什么可以帮您？', '我想订一张两人桌。'],
    cantonese: ['你好，呢度係公園餐廳。有咩可以幫你？', '我想訂兩位。'],
    japanese: [
      'お電話ありがとうございます。さくらレストランです。',
      '二人分の席を予約したいです。',
    ],
    korean: [
      '안녕하세요. 공원 식당입니다. 무엇을 도와드릴까요?',
      '두 명 예약하고 싶어요.',
    ],
    german: [
      'Guten Abend, Restaurant am Park. Was kann ich für Sie tun?',
      'Ich möchte einen Tisch für zwei Personen reservieren.',
    ],
    italian: [
      'Buonasera, Ristorante del Parco. Come posso aiutarla?',
      'Vorrei prenotare un tavolo per due.',
    ],
    spanish: [
      'Buenas tardes, restaurante del Parque. ¿En qué puedo ayudarle?',
      'Quisiera reservar una mesa para dos.',
    ],
    vietnamese: [
      'Xin chào, nhà hàng Công Viên xin nghe.',
      'Tôi muốn đặt bàn cho hai người.',
    ],
  },
  l2_u01_l03_describing_where_you_live: {
    english: [
      "What's your neighborhood like?",
      "It's quiet, with a big park nearby.",
    ],
    french: [
      'Il est comment, ton quartier ?',
      'Il est calme et il y a un grand parc.',
    ],
  },
  l2_u01_l04_talking_about_work_or_school: {
    english: [
      'What do you do during the week?',
      'I study design and work in a café.',
    ],
    french: [
      'Que fais-tu dans la vie ?',
      'J’étudie le design et je travaille dans un café.',
    ],
  },
  l2_u01_l05_making_simple_comparisons: {
    english: [
      'Would you prefer the bus or the train? Why?',
      "I'd take the train. It's faster than the bus.",
    ],
    french: [
      'Tu préfères le bus ou le train ? Pourquoi ?',
      'Je préfère le train, c’est plus rapide.',
    ],
  },
  l2_u02_l01_hotel_check_in: {
    english: [
      'Welcome to our hotel. Do you have a reservation?',
      'Yes, I booked a room under the name Chen.',
    ],
    french: [
      'Bienvenue à l’hôtel ! Vous avez une réservation ?',
      'Oui, j’ai réservé une chambre au nom de Chen.',
    ],
  },
  l2_u02_l02_airport_questions: {
    english: [
      'Hello! Which flight are you taking?',
      "I'm flying to Paris. Where can I check in?",
    ],
    french: [
      'Bonjour ! Vous prenez quel vol ?',
      'Je vais à Paris. Où est le comptoir d’enregistrement ?',
    ],
  },
  l2_u02_l03_transport_problems: {
    english: [
      'The next train has been cancelled. Where are you headed?',
      'I need to get downtown. Is there a bus?',
    ],
    french: [
      'Le prochain train est annulé. Vous allez où ?',
      'Je vais en ville. Il y a un bus ?',
    ],
  },
  l2_u02_l04_buying_tickets: {
    english: [
      'Where would you like to go today?',
      'Two tickets to Oxford, please.',
    ],
    french: [
      'Vous allez où aujourd’hui ?',
      'Deux billets pour Lyon, s’il vous plaît.',
    ],
  },
  l2_u02_l05_asking_for_local_tips: {
    english: [
      "Welcome! What would you like to see while you're here?",
      'I love art. Which museum would you recommend?',
    ],
    french: [
      'Qu’est-ce que vous aimeriez découvrir ici ?',
      'J’aime l’art. Quel musée me conseillez-vous ?',
    ],
  },
  l2_u03_l01_talking_about_friends: {
    english: [
      "What's your best friend like?",
      "She's funny and always ready to help.",
    ],
    french: [
      'Comment est ta meilleure amie ?',
      'Elle est drôle et toujours prête à aider.',
    ],
  },
  l2_u03_l02_weekend_plans: {
    english: [
      'What are your plans for the weekend?',
      "I'm going hiking with a friend on Saturday.",
    ],
    french: [
      'Qu’est-ce que tu fais ce week-end ?',
      'Samedi, je vais faire une randonnée avec un ami.',
    ],
  },
  l2_u03_l03_hobbies_and_interests: {
    english: [
      'What do you enjoy doing in your free time?',
      'I like taking pictures of birds.',
    ],
    french: [
      'Qu’est-ce que tu aimes faire pendant ton temps libre ?',
      'J’aime photographier les oiseaux.',
    ],
  },
  l2_u03_l04_changing_plans_politely: {
    english: [
      'Are we still on for dinner tonight?',
      "I'm sorry, can we move it to tomorrow?",
    ],
    french: [
      'On dîne toujours ensemble ce soir ?',
      'Excuse-moi, on peut reporter à demain ?',
    ],
  },
  l2_u03_l05_giving_simple_reasons: {
    english: [
      'Why did you choose this café?',
      "I came here because it's quiet.",
    ],
    french: ['Pourquoi as-tu choisi ce café ?', 'Parce que c’est calme ici.'],
  },
  l2_u04_l01_answering_follow_up_questions: {
    english: [
      'You said you like traveling. Where did you go last time?',
      'I went to Rome with my sister.',
    ],
    french: [
      'Tu aimes voyager. Où as-tu passé tes dernières vacances ?',
      'J’ai passé une semaine à Rome avec ma sœur.',
    ],
  },
  l2_u04_l02_using_filler_phrases: {
    english: [
      "What's the best meal you've ever had?",
      "Well, let me think. Probably my grandma's soup.",
    ],
    french: [
      'Quel est le meilleur repas de ta vie ?',
      'Alors, laisse-moi réfléchir… La soupe de ma grand-mère, je crois.',
    ],
  },
  l2_u04_l03_pronouncing_common_endings: {
    english: [
      'What did you cook last night?',
      'I cooked rice and baked some potatoes.',
    ],
    french: [
      'Qu’est-ce que tu as préparé hier soir ?',
      'J’ai préparé du riz et des légumes.',
    ],
  },
  l2_u04_l04_short_story_about_yesterday: {
    english: [
      'How was your day yesterday?',
      'I missed the bus, but a friend gave me a ride.',
    ],
    french: [
      'Comment s’est passée ta journée hier ?',
      'J’ai raté le bus, mais un ami m’a accompagné en voiture.',
    ],
  },
  l2_u04_l05_review_roleplay: {
    english: [
      'Hi! How can I help you plan your visit?',
      "I'd like to visit the old town. How can I get there?",
    ],
    french: [
      'Bonjour ! Que voulez-vous visiter ?',
      'Je voudrais visiter la vieille ville. Comment y aller ?',
    ],
  },
};

export function getLessonOpening(
  lesson: LessonListDetail | null,
  mode: PracticeMode,
  learnLanguage?: string | null
): PracticeMessage | undefined {
  if (!lesson?.lesson_key || (mode !== 'guided' && mode !== 'review')) return;
  if (lesson.status != null && lesson.status !== 1) return;
  const language = learnLanguage?.trim().toLowerCase();
  if (!language || language !== lesson.language?.trim().toLowerCase()) return;
  const pair = openings[lesson.lesson_key]?.[language];
  if (!Array.isArray(pair)) return;
  const [content, primary, formal = '', interesting = ''] = pair;
  return {
    role: 'assistant',
    content,
    suggestion: { primary, formal, interesting, hint: '' },
  };
}

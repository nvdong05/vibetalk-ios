import {
  AIResponsePayload,
  ChatMessage,
  Mood,
  Persona,
  StrictnessLevel,
  UserSettings,
} from '../types';

interface SendMessageParams {
  persona: Persona;
  history: ChatMessage[];
  userText?: string;
  audioBase64?: string;
  audioMimeType?: string;
  patience: number;
  mistakeStreak: number;
  settings: UserSettings;
}

const STRICTNESS_PROMPTS: Record<StrictnessLevel, string> = {
  chill:
    'Be mostly friendly and forgiving. Only get mildly annoyed if the user makes repeated major mistakes or gives super lazy 1-word replies.',
  balanced:
    'React naturally like a real human. Get noticeably annoyed if the user repeats mistakes or acts lazy, and scold them humorously when patience drops below 30.',
  savage:
    'Turn up the drama and comedic roasting! Be quick to lose patience on basic mistakes or lazy answers, scold dramatically in mixed English-Vietnamese (always fun/motivating, never hateful), and celebrate wildly when they finally nail it.',
};

const LEVEL_PROMPTS: Record<UserSettings['userLevel'], string> = {
  beginner:
    'User level: Beginner. Use simpler English sentences and ~45% Vietnamese support so they never feel lost.',
  intermediate:
    'User level: Intermediate. Use natural everyday English (~70%) mixed with lively Vietnamese (~30%) for banter and explanations.',
  advanced:
    'User level: Advanced. Use rich natural English, idioms, and slang (~85%), with Vietnamese mostly for punchy comedic reactions and subtle nuance explanations.',
};

function buildSystemInstruction(
  persona: Persona,
  patience: number,
  mistakeStreak: number,
  settings: UserSettings
): string {
  const moodZone =
    patience >= 65
      ? 'HIGH (cheerful / playful / encouraging)'
      : patience >= 35
      ? 'MEDIUM (getting impatient / sarcastic / sighing / nagging)'
      : 'CRITICAL LOW (furious / comedic scolding / dramatic yelling in CAPS & Vietnamese!)';

  return `${persona.systemPrompt}

CURRENT LIVE EMOTIONAL STATE:
- Current Patience Meter: ${patience}/100 -> Zone: ${moodZone}
- Consecutive Mistake / Lazy Streak: ${mistakeStreak}
- Strictness Setting: ${STRICTNESS_PROMPTS[settings.strictness]}
- ${LEVEL_PROMPTS[settings.userLevel]}

CORE RULES:
1. You can freely understand and reply in BOTH English and Vietnamese. Always encourage the user to speak English, but respond naturally if they mix Vietnamese or ask questions in Vietnamese.
2. If the user sends audio, first transcribe accurately what they said in "userTranscript", and also gently catch pronunciation/grammar issues if audible.
3. If the user made an English grammar, word-choice, or unnatural phrasing mistake (or used Konglish/Vietlish), fill the "correction" object with a natural native alternative and a concise, punchy Vietnamese explanation. If their English was natural or they only spoke Vietnamese to ask a question, set "correction" to null.
4. Adjust "patienceDelta" between -25 and +20:
   - Good effort / natural English / fixed a previous mistake -> +10 to +20 (mood: "happy" or "proud").
   - Minor slip -> -5 to +5 (mood: "playful" or "neutral").
   - Repeated basic mistake, super lazy 1-word reply, or trolling -> -15 to -25 (mood: "annoyed", or "furious" if patience - delta < 35).
5. Always put a clean English-only (or primary English) spoken version of your reply in "spokenEnglish" (1-2 sentences max) so the iOS Text-to-Speech voice can read it out loud clearly without stumbling over Vietnamese accents.
6. Optionally provide 1 useful everyday phrase/slang in "vocabTip" when relevant (otherwise null).

YOU MUST RESPOND WITH VALID JSON ONLY (no markdown fences) matching this exact schema:
{
  "userTranscript": "string (only if audio was provided, else empty string)",
  "reply": "string (your human-like bilingual response, 1-4 sentences, expressive and fun)",
  "spokenEnglish": "string (the English part to read aloud via TTS)",
  "mood": "happy" | "playful" | "neutral" | "annoyed" | "furious" | "proud",
  "patienceDelta": number,
  "correction": {
    "original": "string",
    "natural": "string",
    "explanationVi": "string",
    "severity": "minor" | "major"
  } | null,
  "vocabTip": {
    "phrase": "string",
    "meaningVi": "string",
    "example": "string"
  } | null
}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sanitizeMood(raw: unknown): Mood {
  const valid: Mood[] = [
    'happy',
    'playful',
    'neutral',
    'annoyed',
    'furious',
    'proud',
  ];
  return valid.includes(raw as Mood) ? (raw as Mood) : 'neutral';
}

function parseJsonResponse(text: string): AIResponsePayload {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  return {
    userTranscript:
      typeof parsed.userTranscript === 'string'
        ? parsed.userTranscript.trim()
        : undefined,
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Hmm, say that again? Nói lại câu đó xem nào!',
    spokenEnglish:
      typeof parsed.spokenEnglish === 'string' && parsed.spokenEnglish.trim()
        ? parsed.spokenEnglish.trim()
        : typeof parsed.reply === 'string'
        ? parsed.reply
        : 'Say that again!',
    mood: sanitizeMood(parsed.mood),
    patienceDelta:
      typeof parsed.patienceDelta === 'number'
        ? clamp(Math.round(parsed.patienceDelta), -25, 20)
        : 0,
    correction:
      parsed.correction &&
      typeof parsed.correction.natural === 'string' &&
      parsed.correction.natural.trim()
        ? {
            original: String(parsed.correction.original ?? ''),
            natural: String(parsed.correction.natural),
            explanationVi: String(parsed.correction.explanationVi ?? ''),
            severity:
              parsed.correction.severity === 'major' ? 'major' : 'minor',
          }
        : null,
    vocabTip:
      parsed.vocabTip &&
      typeof parsed.vocabTip.phrase === 'string' &&
      parsed.vocabTip.phrase.trim()
        ? {
            phrase: String(parsed.vocabTip.phrase),
            meaningVi: String(parsed.vocabTip.meaningVi ?? ''),
            example: String(parsed.vocabTip.example ?? ''),
          }
        : null,
  };
}

/**
 * Smart offline/demo responder so users can immediately test the personas,
 * anger/patience engine, and bilingual corrections before adding a Gemini API key.
 */
function buildSmartDemoResponse(params: SendMessageParams): AIResponsePayload {
  const { persona, userText = '', patience, mistakeStreak, settings } = params;
  const text = userText.trim();
  const lower = text.toLowerCase();
  const strictMult =
    settings.strictness === 'savage'
      ? 1.4
      : settings.strictness === 'chill'
      ? 0.7
      : 1.0;

  // Common Vietnamese-learner English mistakes for realistic demo detection
  const mistakePatterns: Array<{
    regex: RegExp;
    natural: string;
    explanationVi: string;
    severity: 'minor' | 'major';
  }> = [
    {
      regex: /\byesterday\b.*\b(go|eat|buy|see|do)\b/i,
      natural:
        "Yesterday I went to school and I was starving, so I ate a ton of rice!",
      explanationVi:
        'Có "Yesterday" (quá khứ) thì động từ phải chia quá khứ: go → went, eat → ate, và thiếu "was" trước tính từ "hungry" nhé!',
      severity: 'major',
    },
    {
      regex: /\bi\s+(very|so|too)\s+(hungry|tired|happy|sad|busy|good)\b/i,
      natural: "I'm really hungry / I'm exhausted right now.",
      explanationVi:
        'Trong tiếng Anh không nói "I very hungry" mà phải có động từ to-be: "I\'m very hungry" (hoặc tự nhiên hơn: "I\'m starving!").',
      severity: 'major',
    },
    {
      regex: /\bi\s+am\s+agree\b|\bi'm\s+agree\b/i,
      natural: 'I totally agree with you!',
      explanationVi:
        '"Agree" là động từ thường rồi nên không thêm "am" phía trước. Chỉ cần nói "I agree!" là chuẩn.',
      severity: 'major',
    },
    {
      regex: /\bmany\s+(rice|water|money|time|work)\b/i,
      natural: 'a lot of rice / tons of rice',
      explanationVi:
        'Rice, water, money là danh từ không đếm được nên không dùng "many", hãy dùng "a lot of" hoặc "so much".',
      severity: 'major',
    },
    {
      regex: /\bno\s+have\b/i,
      natural: "I don't have any / I'm out of...",
      explanationVi:
        'Đừng dịch word-by-word từ "không có" thành "no have" nhé! Dùng "I don\'t have..." mới đúng.',
      severity: 'major',
    },
    {
      regex: /\b(he|she|it)\s+don't\b/i,
      natural: "He/She doesn't...",
      explanationVi:
        'Ngôi thứ 3 số ít (he/she/it) phải dùng "doesn\'t", không dùng "don\'t" nha!',
      severity: 'major',
    },
    {
      regex: /\bi\s+fine\b/i,
      natural: "I'm doing pretty well, thanks! How about you?",
      explanationVi:
        'Thiếu "am" ("I\'m fine"), mà người bản xứ cũng ít nói "I\'m fine thank you and you" lắm, thử "I\'m doing great!" cho tự nhiên.',
      severity: 'minor',
    },
  ];

  const matchedMistake = mistakePatterns.find((p) => p.regex.test(text));
  const isLazy = text.length > 0 && text.split(/\s+/).length <= 2 && !/[?]/g.test(text);
  const isMostlyVietnamese =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      text
    ) && !/[a-z]{4,}\s+[a-z]{4,}/i.test(text);

  if (matchedMistake) {
    const rawDrop = Math.round((matchedMistake.severity === 'major' ? -22 : -12) * strictMult);
    const nextPatience = clamp(patience + rawDrop, 0, 100);
    const furious = nextPatience < 35 || mistakeStreak >= 2;

    if (furious) {
      const furiousByPersona: Record<string, { reply: string; en: string }> = {
        linh: {
          reply:
            'ÔI TRỜI ĐẤT ƠI! Are you seriously making that basic mistake AGAIN?! Tôi dạy bao nhiêu lần rồi hả?! Nhìn hộp sửa lỗi bên dưới, đọc to lại câu đúng cho tôi ngay lập tức!',
          en: 'Oh my goodness! Are you seriously making that basic mistake again? Read the corrected sentence out loud right now!',
        },
        minh: {
          reply:
            'THÔI CHỊU ÔNG LUÔN Á! Bro, Google Translate còn không dịch phèn như thế! Fix that sentence right now before my brain explodes, okay?!',
          en: 'Bro, fix that sentence right now before my brain explodes, okay?',
        },
        alex: {
          reply:
            'Này, bình thường mình hiền lắm nhưng câu này sai cơ bản quá rồi đấy! Stop rushing and think for 3 seconds—try saying it again properly!',
          en: 'Stop rushing and think for three seconds. Try saying it again properly!',
        },
        dave: {
          reply:
            'UNACCEPTABLE! Nói câu này trước mặt sếp Tây là rớt phỏng vấn ngay vòng gửi xe! Look at the correction and give me a proper sentence NOW!',
          en: 'Unacceptable! Look at the correction and give me a proper sentence right now!',
        },
      };
      const line = furiousByPersona[persona.id] ?? furiousByPersona.linh;
      return {
        reply: line.reply,
        spokenEnglish: line.en,
        mood: 'furious',
        patienceDelta: rawDrop,
        correction: {
          original: text,
          natural: matchedMistake.natural,
          explanationVi: matchedMistake.explanationVi,
          severity: matchedMistake.severity,
        },
        vocabTip: {
          phrase: "I'm starving",
          meaningVi: 'Đói muốn xỉu (tự nhiên hơn "very hungry")',
          example: "Let's grab some pho, I'm starving!",
        },
      };
    }

    return {
      reply:
        persona.id === 'minh'
          ? `Haha trời ơi bro, nghe câu "${text}" là biết 100% dịch từ tiếng Việt sang rồi! Nói lại kiểu bản xứ xem nào, thử kể tiếp xem sau đó bạn làm gì?`
          : `Khoan đã nào! Câu "${text}" bị vướng lỗi ngữ pháp cơ bản rồi đó nha 😤. Xem phần sửa bên dưới rồi nói lại một câu chuẩn chỉnh cho tôi nghe xem nào!`,
      spokenEnglish:
        'Hold on! That sentence has a basic grammar slip. Check the fix below and try saying it naturally!',
      mood: 'annoyed',
      patienceDelta: rawDrop,
      correction: {
        original: text,
        natural: matchedMistake.natural,
        explanationVi: matchedMistake.explanationVi,
        severity: matchedMistake.severity,
      },
      vocabTip: {
        phrase: 'a ton of',
        meaningVi: 'rất nhiều (dùng cực tự nhiên trong giao tiếp)',
        example: 'I have a ton of homework tonight.',
      },
    };
  }

  if (isLazy) {
    const rawDrop = Math.round(-18 * strictMult);
    const nextPatience = clamp(patience + rawDrop, 0, 100);
    const furious = nextPatience < 35;
    return {
      reply: furious
        ? `NÀY! "${text}"?! Trả lời kiểu tiết kiệm chữ thế định bao giờ mới giỏi tiếng Anh hả?! Give me a FULL sentence right now, don't be lazy!`
        : `Ơ kìa, nhắn mỗi "${text}" cụt lủn thế thôi à? 🙄 Nói dài hơn ít nhất 1 câu hoàn chỉnh xem nào, ví dụ kể thêm lý do đi!`,
      spokenEnglish: furious
        ? 'Hey! Give me a full sentence right now, do not be lazy!'
        : 'Come on, give me a full sentence! Tell me a little more.',
      mood: furious ? 'furious' : 'annoyed',
      patienceDelta: rawDrop,
      correction: null,
      vocabTip: {
        phrase: 'To be honest (TBH)',
        meaningVi: 'Nói thật là... (rất hay dùng để kéo dài câu nói)',
        example: "To be honest, I'm a bit tired today.",
      },
    };
  }

  if (isMostlyVietnamese) {
    return {
      reply:
        persona.id === 'linh'
          ? `Hiểu ý bạn rồi nha! Nhưng mà đang luyện tiếng Anh đó, thử nói ý vừa rồi bằng tiếng Anh xem nào—sai tôi sửa cho, không phải ngại! (Gắn Gemini API Key trong Cài đặt để nói chuyện không giới hạn mọi chủ đề nhé!)`
          : `Haha nghe cũng hợp lý đấy, nhưng thử chuyển câu vừa rồi sang tiếng Anh xem trình độ tới đâu nào! Don't be shy, give it a shot!`,
      spokenEnglish: "I got you! Now try saying that in English—don't be shy, give it a shot!",
      mood: 'playful',
      patienceDelta: 2,
      correction: null,
      vocabTip: {
        phrase: 'Give it a shot',
        meaningVi: 'Cứ thử đi / thử một phát xem sao',
        example: "I've never tried surfing, but I'll give it a shot!",
      },
    };
  }

  if (lower.includes('latte') || lower.includes('coffee')) {
    return {
      reply:
        "Ooh, nice order! 'Can I get an iced latte with less sugar, please?' nghe cực kỳ tự nhiên luôn á! Ở Mỹ người ta cũng hay nói 'half-sweet' thay cho 'less sugar'. Would you like anything to eat with that?",
      spokenEnglish:
        'Ooh, nice order! That sounds super natural. Would you like anything to eat with that?',
      mood: 'proud',
      patienceDelta: 15,
      correction: null,
      vocabTip: {
        phrase: 'half-sweet / light ice',
        meaningVi: 'ít đường (50%) / ít đá khi gọi đồ uống',
        example: 'Can I get an iced latte, half-sweet with light ice?',
      },
    };
  }

  return {
    reply:
      persona.id === 'dave'
        ? "Not bad at all! Câu này khá rõ ý đấy. Now tell me—what's one challenge you faced recently and how did you handle it? (Mẹo: Gắn Gemini API Key miễn phí trong mục Cài đặt để AI chat tự do 100% mọi chủ đề!)"
        : "Nice!! Nghe tự nhiên hẳn ra luôn đó, tôi bắt đầu thấy ưng cái bụng rồi nha 😄! Tell me more—what's your plan for the rest of the day? (Nhớ thêm Gemini API Key miễn phí trong Cài đặt để mở khóa chế độ AI thông minh không giới hạn nhé!)",
    spokenEnglish:
      "Nice! That sounds really natural. Tell me more—what's your plan for the rest of the day?",
    mood: 'happy',
    patienceDelta: 12,
    correction: null,
    vocabTip: {
      phrase: 'For the rest of the day',
      meaningVi: 'Trong phần thời gian còn lại của ngày hôm nay',
      example: "I'm just gonna chill for the rest of the day.",
    },
  };
}

export async function sendMessageToAI(
  params: SendMessageParams
): Promise<AIResponsePayload> {
  const {
    persona,
    history,
    userText,
    audioBase64,
    audioMimeType,
    patience,
    mistakeStreak,
    settings,
  } = params;

  const apiKey = settings.apiKey.trim();

  // If no Gemini API key yet, use the lively Smart Demo engine
  if (!apiKey) {
    if (audioBase64 && !userText) {
      return {
        userTranscript: '(Ghi âm giọng nói — cần Gemini API Key để nghe & chấm phát âm)',
        reply:
          'Mình đã thu âm giọng bạn rồi! Để AI nghe trực tiếp giọng nói của bạn, chép lại lời nói và chấm phát âm/ngữ pháp chuẩn xác, bạn hãy vào tab ⚙️ Cài đặt và dán Gemini API Key (miễn phí trên Google AI Studio) nhé!',
        spokenEnglish:
          'I recorded your voice! Add your free Gemini API key in Settings so I can actually listen to your pronunciation.',
        mood: 'playful',
        patienceDelta: 0,
        correction: null,
        vocabTip: null,
      };
    }
    // Brief natural typing delay
    await new Promise((resolve) => setTimeout(resolve, 650));
    return buildSmartDemoResponse(params);
  }

  const systemInstruction = buildSystemInstruction(
    persona,
    patience,
    mistakeStreak,
    settings
  );

  // Build recent conversation turns for Gemini
  const recentHistory = history.slice(-14).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));

  const currentParts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (audioBase64) {
    currentParts.push({
      inlineData: {
        mimeType: audioMimeType || 'audio/mp4',
        data: audioBase64,
      },
    });
    currentParts.push({
      text:
        userText?.trim() ||
        'Listen to my voice message above, transcribe what I said in userTranscript, react in character according to your current patience/mood, and correct any English grammar or pronunciation mistakes.',
    });
  } else {
    currentParts.push({ text: userText || '' });
  }

  const requestedModel =
    settings.model.trim() && settings.model.trim() !== 'gemini-2.5-flash'
      ? settings.model.trim()
      : 'gemini-3.5-flash-lite';

  const candidateModels = Array.from(
    new Set([
      requestedModel,
      'gemini-3.5-flash-lite',
      'gemini-3-flash-preview',
      'gemini-2.5-flash-lite',
    ])
  );

  const payloadBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      ...recentHistory,
      {
        role: 'user',
        parts: currentParts,
      },
    ],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: 'application/json',
    },
  });

  let lastStatus = 0;
  let lastErrBody = '';

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadBody,
    });

    if (response.ok) {
      const data = await response.json();
      const rawText: string | undefined =
        data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new Error('AI không trả về nội dung. Vui lòng thử lại.');
      }

      return parseJsonResponse(rawText);
    }

    lastStatus = response.status;
    lastErrBody = await response.text().catch(() => '');

    // Only retry another model when the model itself is unavailable (404)
    if (response.status !== 404) {
      break;
    }
  }

  throw new Error(
    `Gemini API lỗi (${lastStatus}): ${lastErrBody.slice(0, 180)}`
  );
}

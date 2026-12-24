import {
  AIResponsePayload,
  ChatMessage,
  Mood,
  Persona,
  SpeechSegment,
  StrictnessLevel,
  UserSettings,
} from '../types';
import { splitBilingualText } from './speech';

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
    'User level: Beginner. Use simpler English sentences and ~50% Vietnamese support so they never feel lost.',
  intermediate:
    'User level: Intermediate. Use natural everyday English (~65%) mixed with lively Vietnamese (~35%) for banter and explanations.',
  advanced:
    'User level: Advanced. Use rich natural English, idioms, and slang (~80%), with Vietnamese for punchy comedic reactions and subtle nuance explanations.',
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
1. The user may speak or type in VIETNAMESE, ENGLISH, or a MIX of both. Always understand Vietnamese fluently! Never fail or refuse when the user speaks Vietnamese—respond naturally in character, answer their Vietnamese question or translate/coach how to say it in natural English, and gently nudge them to try saying it in English too.
2. If audio is provided, transcribe accurately what the user said (whether Vietnamese, English, or mixed) into "userTranscript".
3. If the user made an English grammar, word-choice, or pronunciation mistake, fill the "correction" object with a natural native alternative and a concise Vietnamese explanation. If they spoke Vietnamese only (asking a question or chatting), set "correction" to null (or give a helpful English suggestion in "vocabTip").
4. Adjust "patienceDelta" between -25 and +20:
   - Good effort / natural English / fixed a previous mistake -> +10 to +20 (mood: "happy" or "proud").
   - Normal Vietnamese chat or minor slip -> -5 to +5 (mood: "playful" or "neutral").
   - Repeated basic mistake, super lazy 1-word reply, or trolling -> -15 to -25 (mood: "annoyed", or "furious" if patience + delta < 35).
5. Break your spoken "reply" into "speechSegments", where each segment is tagged with "vi" for Vietnamese text and "en" for English text so iOS Text-to-Speech reads Vietnamese in a Vietnamese voice and English in an English voice seamlessly!
6. Optionally provide 1 useful everyday phrase/slang in "vocabTip" when relevant (otherwise null).

RESPOND WITH VALID JSON ONLY (no markdown fences) matching this exact structure:
{
  "userTranscript": "string (exact Vietnamese/English transcript if audio was provided, else empty string)",
  "reply": "string (your human-like bilingual response, 1-4 sentences, expressive and fun)",
  "spokenEnglish": "string (short English summary or English part of reply)",
  "speechSegments": [
    { "text": "Vietnamese or English sentence chunk", "lang": "vi" }
  ],
  "mood": "happy" | "playful" | "neutral" | "annoyed" | "furious" | "proud",
  "patienceDelta": 0,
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

function sanitizeSegments(raw: unknown, fallbackReply: string): SpeechSegment[] {
  if (Array.isArray(raw)) {
    const valid = raw
      .filter(
        (item): item is { text: string; lang: string } =>
          Boolean(item) && typeof item.text === 'string' && item.text.trim().length > 0
      )
      .map((item) => ({
        text: item.text.trim(),
        lang: item.lang === 'vi' ? ('vi' as const) : ('en' as const),
      }));
    if (valid.length > 0) return valid;
  }
  return splitBilingualText(fallbackReply);
}

function parseJsonResponse(text: string): AIResponsePayload {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown> | null = null;

  try {
    const candidate = JSON.parse(cleaned);
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      parsed = candidate as Record<string, unknown>;
    }
  } catch {
    // Try extracting the outermost JSON object if the model added extra commentary
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const sliced = cleaned.slice(firstBrace, lastBrace + 1);
        const candidate = JSON.parse(sliced);
        if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
          parsed = candidate as Record<string, unknown>;
        }
      } catch {
        parsed = null;
      }
    }
  }

  // Graceful fallback: never crash the chat if the model returned plain text
  if (!parsed) {
    const fallbackText =
      cleaned || 'Hmm, nói lại câu đó xem nào? Say that again!';
    return {
      reply: fallbackText,
      spokenEnglish: fallbackText,
      speechSegments: splitBilingualText(fallbackText),
      mood: 'neutral',
      patienceDelta: 0,
      correction: null,
      vocabTip: null,
    };
  }

  const reply =
    typeof parsed.reply === 'string' && parsed.reply.trim()
      ? parsed.reply.trim()
      : 'Hmm, say that again? Nói lại câu đó xem nào!';

  const rawCorrection = parsed.correction as Record<string, unknown> | null;
  const rawVocab = parsed.vocabTip as Record<string, unknown> | null;

  return {
    userTranscript:
      typeof parsed.userTranscript === 'string' && parsed.userTranscript.trim()
        ? parsed.userTranscript.trim()
        : undefined,
    reply,
    spokenEnglish:
      typeof parsed.spokenEnglish === 'string' && parsed.spokenEnglish.trim()
        ? parsed.spokenEnglish.trim()
        : reply,
    speechSegments: sanitizeSegments(parsed.speechSegments, reply),
    mood: sanitizeMood(parsed.mood),
    patienceDelta:
      typeof parsed.patienceDelta === 'number'
        ? clamp(Math.round(parsed.patienceDelta), -25, 20)
        : 0,
    correction:
      rawCorrection &&
      typeof rawCorrection.natural === 'string' &&
      rawCorrection.natural.trim()
        ? {
            original: String(rawCorrection.original ?? ''),
            natural: String(rawCorrection.natural),
            explanationVi: String(rawCorrection.explanationVi ?? ''),
            severity: rawCorrection.severity === 'major' ? 'major' : 'minor',
          }
        : null,
    vocabTip:
      rawVocab &&
      typeof rawVocab.phrase === 'string' &&
      rawVocab.phrase.trim()
        ? {
            phrase: String(rawVocab.phrase),
            meaningVi: String(rawVocab.meaningVi ?? ''),
            example: String(rawVocab.example ?? ''),
          }
        : null,
  };
}

/**
 * Builds clean alternating user/model Gemini history, skipping error messages
 * and any leading model greeting so Gemini never rejects malformed turns.
 */
function buildGeminiHistory(
  history: ChatMessage[]
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  const usable = history
    .filter((m) => !m.isError && !m.text.startsWith('⚠️') && m.text.trim().length > 0)
    .slice(-14);

  const turns: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const msg of usable) {
    const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';
    if (turns.length === 0 && role === 'model') {
      continue;
    }
    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${msg.text}`;
    } else {
      turns.push({ role, parts: [{ text: msg.text }] });
    }
  }

  // Ensure the last turn in history is 'model' so the new 'user' turn alternates cleanly
  if (turns.length > 0 && turns[turns.length - 1].role === 'user') {
    turns.pop();
  }

  return turns;
}

/**
 * Smart offline/demo responder so users can immediately test personas,
 * bilingual TTS, anger/patience engine, and corrections before adding an API key.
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

  const mistakePatterns: Array<{
    regex: RegExp;
    natural: string;
    explanationVi: string;
    severity: 'minor' | 'major';
  }> = [
    {
      regex: /\byesterday\b.*\b(go|eat|buy|see|do)\b/i,
      natural:
        'Yesterday I went to school and I was starving, so I ate a ton of rice!',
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
        'Đừng dịch từng từ "không có" thành "no have" nhé! Dùng "I don\'t have..." mới đúng.',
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
  const isLazy =
    text.length > 0 && text.split(/\s+/).length <= 2 && !/[?]/g.test(text);
  const isMostlyVietnamese =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      text
    ) && !/[a-z]{4,}\s+[a-z]{4,}/i.test(text);

  if (matchedMistake) {
    const rawDrop = Math.round(
      (matchedMistake.severity === 'major' ? -22 : -12) * strictMult
    );
    const nextPatience = clamp(patience + rawDrop, 0, 100);
    const furious = nextPatience < 35 || mistakeStreak >= 2;

    if (furious) {
      const furiousByPersona: Record<string, string> = {
        linh: 'ÔI TRỜI ĐẤT ƠI! Are you seriously making that basic mistake AGAIN?! Tôi dạy bao nhiêu lần rồi hả?! Nhìn hộp sửa lỗi bên dưới, đọc to lại câu đúng cho tôi ngay lập tức!',
        minh: 'THÔI CHỊU ÔNG LUÔN Á! Bro, Google Translate còn không dịch phèn như thế! Fix that sentence right now before my brain explodes, okay?!',
        alex: 'Này, bình thường mình hiền lắm nhưng câu này sai cơ bản quá rồi đấy! Stop rushing and think for 3 seconds. Try saying it again properly!',
        dave: 'UNACCEPTABLE! Nói câu này trước mặt sếp Tây là rớt phỏng vấn ngay vòng gửi xe! Look at the correction and give me a proper sentence NOW!',
      };
      const reply = furiousByPersona[persona.id] ?? furiousByPersona.linh;
      return {
        reply,
        spokenEnglish: reply,
        speechSegments: splitBilingualText(reply),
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

    const reply =
      persona.id === 'minh'
        ? `Haha trời ơi bro, nghe câu "${text}" là biết 100% dịch từ tiếng Việt sang rồi! Try saying it like a native, sau đó kể tiếp xem bạn làm gì?`
        : `Khoan đã nào! Câu "${text}" bị vướng lỗi ngữ pháp cơ bản rồi đó nha. Check the fix below and try saying it naturally!`;

    return {
      reply,
      spokenEnglish: reply,
      speechSegments: splitBilingualText(reply),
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
    const reply = furious
      ? `NÀY! "${text}"?! Trả lời kiểu tiết kiệm chữ thế định bao giờ mới giỏi tiếng Anh hả?! Give me a FULL sentence right now, don't be lazy!`
      : `Ơ kìa, nhắn mỗi "${text}" cụt lủn thế thôi à? Come on, give me a full sentence! Kể thêm lý do đi xem nào!`;
    return {
      reply,
      spokenEnglish: reply,
      speechSegments: splitBilingualText(reply),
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
    const reply =
      persona.id === 'linh'
        ? 'Hiểu ý bạn rồi nha! Nhưng mà đang luyện tiếng Anh đó, thử nói ý vừa rồi bằng tiếng Anh xem nào. Don\'t be shy, give it a shot!'
        : 'Haha nghe cũng hợp lý đấy, nhưng thử chuyển câu vừa rồi sang tiếng Anh xem trình độ tới đâu nào! Give it a shot!';
    return {
      reply,
      spokenEnglish: reply,
      speechSegments: splitBilingualText(reply),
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
    const reply =
      "Ooh, nice order! Câu này nghe cực kỳ tự nhiên luôn á! Ở Mỹ người ta cũng hay nói 'half-sweet' thay cho 'less sugar'. Would you like anything to eat with that?";
    return {
      reply,
      spokenEnglish: reply,
      speechSegments: splitBilingualText(reply),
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

  const reply =
    persona.id === 'dave'
      ? "Not bad at all! Câu này khá rõ ý đấy. Now tell me, what's one challenge you faced recently?"
      : "Nice! Nghe tự nhiên hẳn ra luôn đó, tôi bắt đầu thấy ưng cái bụng rồi nha! Tell me more, what's your plan for the rest of the day?";

  return {
    reply,
    spokenEnglish: reply,
    speechSegments: splitBilingualText(reply),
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

  if (!apiKey) {
    if (audioBase64 && !userText) {
      const reply =
        'Mình đã thu âm giọng bạn rồi! Để AI nghe trực tiếp giọng nói tiếng Anh lẫn tiếng Việt của bạn, hãy vào tab Cài đặt và dán Gemini API Key miễn phí nhé!';
      return {
        userTranscript:
          '(Ghi âm giọng nói — cần Gemini API Key để nghe & chấm phát âm)',
        reply,
        spokenEnglish: reply,
        speechSegments: splitBilingualText(reply),
        mood: 'playful',
        patienceDelta: 0,
        correction: null,
        vocabTip: null,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
    return buildSmartDemoResponse(params);
  }

  const systemInstruction = buildSystemInstruction(
    persona,
    patience,
    mistakeStreak,
    settings
  );

  const recentHistory = buildGeminiHistory(history);

  const currentParts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (audioBase64) {
    // Strip codec suffixes (e.g. "audio/mp4;codecs=mp4a.40.2" -> "audio/mp4")
    const cleanMime = (audioMimeType || 'audio/mp4').split(';')[0].trim() || 'audio/mp4';
    currentParts.push({
      inlineData: {
        mimeType: cleanMime,
        data: audioBase64,
      },
    });
    currentParts.push({
      text:
        userText?.trim() ||
        'Listen to my voice message above. I may be speaking Vietnamese, English, or a mix of both. Transcribe exactly what I said into "userTranscript", reply naturally in character (mixing Vietnamese and English), fill "speechSegments" with accurate "vi" and "en" language tags so the app speaks both languages properly, and provide a correction if I made an English mistake.',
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
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim();

      if (!rawText) {
        const blockReason =
          data?.candidates?.[0]?.finishReason ||
          data?.promptFeedback?.blockReason ||
          'EMPTY';
        throw new Error(`AI không trả về nội dung (${blockReason}). Thử nói lại nhé!`);
      }

      return parseJsonResponse(rawText);
    }

    lastStatus = response.status;
    lastErrBody = await response.text().catch(() => '');

    if (response.status !== 404) {
      break;
    }
  }

  throw new Error(
    `Gemini API lỗi (${lastStatus}): ${lastErrBody.slice(0, 220)}`
  );
}

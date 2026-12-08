import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { env } from '../config/env.ts';
import type {
  CampusDatabase,
  CampusEventRecord,
  ComplaintCategory,
  LostFoundItemRecord,
} from '../config/store.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getClient(): GoogleGenAI | null {
  const key = env.geminiApiKey;
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    return fallback;
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Gemini request timed out')), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    timeoutMs?: number;
  }
): Promise<{ text: string | undefined; modelUsed: string }> {
  const timeoutMs = params.timeoutMs ?? 6000;

  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: params.contents as never,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
          ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
          ...(params.responseSchema ? { responseSchema: params.responseSchema as never } : {}),
        },
      }),
      timeoutMs
    );
    return { text: res.text, modelUsed: PRIMARY_MODEL };
  } catch (primaryErr) {
    console.warn(`[Gemini] ${PRIMARY_MODEL} unavailable, failing over to ${FALLBACK_MODEL}:`, (primaryErr as Error).message);
    const res = await withTimeout(
      ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: params.contents as never,
        config: {
          ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
          ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
          ...(params.responseSchema ? { responseSchema: params.responseSchema as never } : {}),
        },
      }),
      timeoutMs
    );
    return { text: res.text, modelUsed: FALLBACK_MODEL };
  }
}

function buildSmartDatabaseFallback(question: string, userId: string, db: CampusDatabase): CampusAssistantResult {
  const q = question.toLowerCase();
  const availableSeats = db.librarySeats.filter((s) => s.status === 'available');
  const approvedEvents = db.campusEvents.filter((e) => e.approvalStatus === 'approved');
  const pendingOrders = db.foodOrders.filter((o) => ['Pending', 'Accepted', 'Preparing'].includes(o.status));
  const myOrders = db.foodOrders.filter((o) => o.userId === userId && !['Delivered', 'Cancelled'].includes(o.status));

  if (/library|seat|study|book|quiet/.test(q)) {
    const sample = availableSeats.slice(0, 5).map((s) => `${s.seatNumber} (Floor ${s.floor})`).join(', ');
    return {
      answer:
        availableSeats.length > 0
          ? `Central Smart Library currently has ${availableSeats.length} of ${db.librarySeats.length} seats available. Open seats include: ${sample}. Scan the entrance QR or select any available seat in Smart Library to occupy or reserve it.`
          : `All ${db.librarySeats.length} seats in Central Smart Library are currently occupied or reserved. Check back shortly for auto-expired reservations.`,
      suggestedLinks: [{ label: 'Smart Library', path: '/library' }],
      aiPowered: false,
    };
  }

  if (/food|canteen|order|eat|menu|coffee|lunch|snack|rush|wait/.test(q)) {
    const items = db.menuItems.filter((m) => m.available).slice(0, 4).map((m) => `${m.name} (₹${m.price})`).join(', ');
    const orderInfo = myOrders[0]
      ? ` Your active order ${myOrders[0].orderCode} for Table ${myOrders[0].tableNumber} is currently ${myOrders[0].status}.`
      : '';
    return {
      answer: `You can order directly from your canteen table by selecting your table number (T01–T08) or scanning the table QR in Smart Canteen. Popular items right now: ${items}. Currently ${pendingOrders.length} orders are in the kitchen queue.${orderInfo}`,
      suggestedLinks: [{ label: 'Smart Canteen', path: '/canteen' }],
      aiPowered: false,
    };
  }

  if (/event|hackathon|workshop|expo|today|seminar/.test(q)) {
    const list = approvedEvents.map((e) => `• ${e.title} (${e.eventDate}, ${e.eventTime} at ${e.venue})`).join('\n');
    return {
      answer:
        approvedEvents.length > 0
          ? `Upcoming approved campus events:\n${list}`
          : 'There are currently no upcoming approved events.',
      suggestedLinks: [{ label: 'Campus Events', path: '/events' }],
      aiPowered: false,
    };
  }

  if (/fan|broken|report|complaint|electric|water|wifi|internet|clean|repair/.test(q)) {
    return {
      answer:
        'To report a broken classroom fan or any maintenance issue, open Smart Complaints, enter the issue title and room location, and attach a photo if available. The system automatically categorizes priority and routes it to maintenance staff.',
      suggestedLinks: [{ label: 'Smart Complaints', path: '/complaints' }],
      aiPowered: false,
    };
  }

  if (/lost|found|bag|id card|calculator|headphones/.test(q)) {
    return {
      answer: `There are currently ${db.lostFoundItems.filter((i) => i.status === 'open').length} open Lost & Found reports. You can upload an item photo in AI Lost & Found to check matches and message the reporter safely.`,
      suggestedLinks: [{ label: 'AI Lost & Found', path: '/lost-found' }],
      aiPowered: false,
    };
  }

  // Location / navigation lookup
  const matchedLoc = db.campusLocations.find(
    (l) =>
      q.includes(l.name.toLowerCase()) ||
      q.includes(l.code.toLowerCase()) ||
      (q.includes('computer') && l.name.toLowerCase().includes('computer')) ||
      (q.includes('lab') && l.category === 'Laboratory') ||
      (q.includes('exam') && l.name.toLowerCase().includes('examination')) ||
      (q.includes('faculty') && l.category === 'Faculty Office')
  );

  if (matchedLoc || /where|location|map|room|lab|department|office|building/.test(q)) {
    if (matchedLoc) {
      return {
        answer: `${matchedLoc.name} (${matchedLoc.code}) is in ${matchedLoc.building}, ${matchedLoc.floor}. Hours: ${matchedLoc.hours}. ${matchedLoc.walkingNotes}`,
        suggestedLinks: [{ label: 'Campus Navigation', path: '/navigation' }],
        aiPowered: false,
      };
    }
    const locs = db.campusLocations.slice(0, 5).map((l) => `${l.name} (${l.building}, ${l.floor})`).join('; ');
    return {
      answer: `Key campus locations: ${locs}. Open Campus Navigation for walking routes between buildings.`,
      suggestedLinks: [{ label: 'Campus Navigation', path: '/navigation' }],
      aiPowered: false,
    };
  }

  return {
    answer: `Live campus status: Central Smart Library has ${availableSeats.length}/${db.librarySeats.length} seats available; Smart Canteen has ${pendingOrders.length} active kitchen orders and ${db.menuItems.filter((m) => m.available).length} menu items; ${approvedEvents.length} campus events are open for registration.`,
    suggestedLinks: [
      { label: 'Smart Library', path: '/library' },
      { label: 'Smart Canteen', path: '/canteen' },
      { label: 'Campus Navigation', path: '/navigation' },
    ],
    aiPowered: false,
  };
}

export interface CampusAssistantResult {
  answer: string;
  suggestedLinks: Array<{ label: string; path: string }>;
  aiPowered: boolean;
}

export async function answerCampusQuestion(params: {
  question: string;
  userId: string;
  userRole: string;
  userName: string;
  db: CampusDatabase;
}): Promise<CampusAssistantResult> {
  const { question, userId, userRole, userName, db } = params;

  const availableSeats = db.librarySeats.filter((s) => s.status === 'available');
  const occupiedCount = db.librarySeats.filter((s) => s.status === 'occupied').length;
  const reservedCount = db.librarySeats.filter((s) => s.status === 'reserved').length;

  const approvedEvents = db.campusEvents.filter((e) => e.approvalStatus === 'approved');
  const activeOrders = db.foodOrders.filter(
    (o) => o.userId === userId && !['Delivered', 'Cancelled'].includes(o.status)
  );
  const pendingKitchenOrders = db.foodOrders.filter((o) =>
    ['Pending', 'Accepted', 'Preparing'].includes(o.status)
  );

  const groundTruthContext = {
    user: { name: userName, role: userRole },
    library: {
      name: db.libraries[0]?.name || 'Central Smart Library',
      totalSeats: db.librarySeats.length,
      availableCount: availableSeats.length,
      occupiedCount,
      reservedCount,
      sampleAvailableSeats: availableSeats.slice(0, 6).map((s) => `${s.seatNumber} (Floor ${s.floor}, ${s.section})`),
    },
    canteen: {
      activeQueueOrders: pendingKitchenOrders.length,
      menuItems: db.menuItems.filter((m) => m.available).map((m) => `${m.name} (₹${m.price})`),
      userActiveOrders: activeOrders.map((o) => ({
        orderCode: o.orderCode,
        table: o.tableNumber,
        status: o.status,
        etaMinutes: o.estimatedMinutes,
      })),
    },
    upcomingEvents: approvedEvents.slice(0, 5).map((e) => ({
      title: e.title,
      date: e.eventDate,
      time: e.eventTime,
      venue: e.venue,
      category: e.category,
    })),
    campusLocations: db.campusLocations.map((l) => ({
      name: l.name,
      code: l.code,
      building: l.building,
      floor: l.floor,
      walkingNotes: l.walkingNotes,
      hours: l.hours,
    })),
    recentAnnouncements: db.announcements.slice(0, 3).map((a) => ({
      title: a.title,
      summary: a.aiSummary || a.content,
      department: a.department,
    })),
  };

  const ai = getClient();
  if (!ai) {
    return buildSmartDatabaseFallback(question, userId, db);
  }

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Student/User Question: "${question}"\n\nAuthoritative Live Campus Database Snapshot:\n${JSON.stringify(groundTruthContext, null, 2)}`,
      systemInstruction:
        'You are CampusOne AI, the official campus assistant. Answer questions concisely and accurately using ONLY the provided Authoritative Live Campus Database Snapshot. NEVER invent seat numbers, event times, order statuses, or buildings not present in the snapshot. Recommend relevant campus module links using only valid paths: /library, /canteen, /events, /lost-found, /marketplace, /complaints, /navigation, /notifications.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: 'Helpful, factual answer grounded strictly in the live database snapshot.',
          },
          suggestedLinks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                path: { type: Type.STRING },
              },
            },
          },
        },
      },
      timeoutMs: 6500,
    });

    const parsed = safeJsonParse<{ answer: string; suggestedLinks: Array<{ label: string; path: string }> }>(text, {
      answer: buildSmartDatabaseFallback(question, userId, db).answer,
      suggestedLinks: buildSmartDatabaseFallback(question, userId, db).suggestedLinks,
    });

    const validPaths = new Set([
      '/library',
      '/canteen',
      '/events',
      '/lost-found',
      '/marketplace',
      '/complaints',
      '/navigation',
      '/notifications',
    ]);

    return {
      answer: parsed.answer || buildSmartDatabaseFallback(question, userId, db).answer,
      suggestedLinks: (parsed.suggestedLinks || []).filter((l) => validPaths.has(l.path)).slice(0, 3),
      aiPowered: true,
    };
  } catch (err) {
    console.warn('[Gemini] Campus Assistant fallback triggered:', (err as Error).message);
    return buildSmartDatabaseFallback(question, userId, db);
  }
}

export async function categorizeComplaintWithAI(params: {
  title: string;
  description: string;
  location: string;
}): Promise<{
  category: ComplaintCategory;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  note: string;
  aiPowered: boolean;
}> {
  const ai = getClient();
  const fallback = () => {
    const text = `${params.title} ${params.description}`.toLowerCase();
    let category: ComplaintCategory = 'Other campus issues';
    if (/fan|light|power|switch|ac|socket|electric/.test(text)) category = 'Electricity';
    else if (/water|leak|tap|pipe|washroom|drink/.test(text)) category = 'Water';
    else if (/wifi|internet|network|router|lan/.test(text)) category = 'Internet connectivity';
    else if (/desk|chair|bench|table|door|window/.test(text)) category = 'Furniture';
    else if (/clean|trash|dust|spill|floor/.test(text)) category = 'Cleanliness';
    else if (/projector|board|room|lab|classroom/.test(text)) category = 'Classroom maintenance';

    return {
      category,
      priority: (/spark|flood|short|urgent|broken/.test(text) ? 'High' : 'Medium') as 'High' | 'Medium',
      note: 'Automated keyword triage applied.',
      aiPowered: false,
    };
  };

  if (!ai) return fallback();

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Classify this campus maintenance complaint:\nTitle: ${params.title}\nDescription: ${params.description}\nLocation: ${params.location}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description:
              'Must be exactly one of: Electricity, Water, Classroom maintenance, Cleanliness, Internet connectivity, Furniture, Other campus issues',
          },
          priority: {
            type: Type.STRING,
            description: 'Must be one of: Low, Medium, High, Urgent',
          },
          note: {
            type: Type.STRING,
            description: 'Short 1-sentence maintenance triage note for campus staff.',
          },
        },
      },
      timeoutMs: 5000,
    });

    const parsed = safeJsonParse<{ category: string; priority: string; note: string }>(text, {
      category: 'Other campus issues',
      priority: 'Medium',
      note: 'Submitted for maintenance review.',
    });

    const allowedCategories: ComplaintCategory[] = [
      'Electricity',
      'Water',
      'Classroom maintenance',
      'Cleanliness',
      'Internet connectivity',
      'Furniture',
      'Other campus issues',
    ];
    const allowedPriorities = ['Low', 'Medium', 'High', 'Urgent'] as const;

    const validCategory = allowedCategories.includes(parsed.category as ComplaintCategory)
      ? (parsed.category as ComplaintCategory)
      : fallback().category;
    const validPriority = allowedPriorities.includes(parsed.priority as (typeof allowedPriorities)[number])
      ? (parsed.priority as (typeof allowedPriorities)[number])
      : 'Medium';

    return {
      category: validCategory,
      priority: validPriority,
      note: parsed.note,
      aiPowered: true,
    };
  } catch (err) {
    console.warn('[Gemini] Complaint classification fallback:', (err as Error).message);
    return fallback();
  }
}

export async function summarizeNoticeText(title: string, content: string): Promise<string> {
  const ai = getClient();
  if (!ai) {
    return content.length > 140 ? `${content.slice(0, 137)}...` : content;
  }
  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Summarize this campus announcement in one crisp sentence (max 25 words) highlighting action items, dates, and venue:\nTitle: ${title}\nContent: ${content}`,
      timeoutMs: 4500,
    });
    return (text || '').trim() || content.slice(0, 140);
  } catch {
    return content.length > 140 ? `${content.slice(0, 137)}...` : content;
  }
}

export async function analyzeLostFoundReport(params: {
  reportType: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  imageBase64?: string;
  imageMimeType?: string;
  candidates: LostFoundItemRecord[];
}): Promise<{
  summary: string;
  tags: string[];
  primaryColors: string[];
  suggestedMatches: string[];
  aiPowered: boolean;
}> {
  const ai = getClient();
  const candidatePool = params.candidates.slice(0, 15).map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    location: c.location,
  }));

  const keywordFallback = () => {
    const words = `${params.title} ${params.description}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const matches = candidatePool
      .filter((c) => words.some((w) => `${c.title} ${c.description}`.toLowerCase().includes(w)))
      .map((c) => c.id)
      .slice(0, 3);
    return {
      summary: `${params.title} — ${params.description.slice(0, 100)}`,
      tags: [...new Set(words.slice(0, 6))],
      primaryColors: [],
      suggestedMatches: matches,
      aiPowered: false,
    };
  };

  if (!ai) return keywordFallback();

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (params.imageBase64 && params.imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: params.imageMimeType,
          data: params.imageBase64,
        },
      });
    }
    parts.push({
      text: `Analyze this ${params.reportType} campus item report and compare against opposite-type candidate reports to suggest potential matches.\nTitle: ${params.title}\nDescription: ${params.description}\nCategory: ${params.category}\n\nCandidate reports:\n${JSON.stringify(candidatePool)}`,
    });

    const { text } = await generateWithFallback(ai, {
      contents: { parts },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          primaryColors: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedMatches: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Array of matching candidate IDs from the provided Candidate reports list only.',
          },
        },
      },
      timeoutMs: 6500,
    });

    const parsed = safeJsonParse<{
      summary: string;
      tags: string[];
      primaryColors: string[];
      suggestedMatches: string[];
    }>(text, keywordFallback());

    const validIds = new Set(candidatePool.map((c) => c.id));
    return {
      summary: parsed.summary || params.title,
      tags: (parsed.tags || []).slice(0, 8),
      primaryColors: (parsed.primaryColors || []).slice(0, 4),
      suggestedMatches: (parsed.suggestedMatches || []).filter((id) => validIds.has(id)).slice(0, 4),
      aiPowered: true,
    };
  } catch (err) {
    console.warn('[Gemini] Lost & Found analysis fallback:', (err as Error).message);
    return keywordFallback();
  }
}

export async function explainCanteenRushWithAI(params: {
  activeOrdersCount: number;
  preparingCount: number;
  estimatedWaitMinutes: number;
  crowdLevel: 'Low' | 'Moderate' | 'Busy';
  hourOfDay: number;
  topMenuItems: string[];
}): Promise<{ explanation: string; recommendation: string; aiPowered: boolean }> {
  const ai = getClient();
  const fallback = {
    explanation: `Estimated wait is ~${params.estimatedWaitMinutes} minutes based on ${params.activeOrdersCount} active orders (${params.preparingCount} currently preparing) at ${params.hourOfDay}:00.`,
    recommendation:
      params.crowdLevel === 'Busy'
        ? 'Choose quick-prep beverages or snacks to reduce wait time.'
        : 'Kitchen queue is light—great time to order full meal bowls.',
    aiPowered: false,
  };

  if (!ai) return fallback;

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Canteen metrics (from real order database, no camera sensors): ${JSON.stringify(params)}`,
      systemInstruction:
        'Explain the canteen waiting time estimate in plain, helpful language based strictly on order queue metrics and time-of-day patterns. Never claim live camera/sensor crowd detection.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          explanation: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
      },
      timeoutMs: 3500,
    });
    const parsed = safeJsonParse<{ explanation: string; recommendation: string }>(text, fallback);
    return { ...parsed, aiPowered: true };
  } catch {
    return fallback;
  }
}

export async function recommendEventsWithAI(params: {
  department: string;
  interests: string[];
  events: CampusEventRecord[];
}): Promise<{ recommendedEventIds: string[]; rationale: string; aiPowered: boolean }> {
  const ai = getClient();
  const list = params.events.map((e) => ({
    id: e.id,
    title: e.title,
    category: e.category,
    date: e.eventDate,
    description: e.description,
  }));

  if (!ai || list.length === 0) {
    return {
      recommendedEventIds: list.slice(0, 2).map((e) => e.id),
      rationale: 'Highlighted upcoming approved campus events.',
      aiPowered: false,
    };
  }

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Student Department: ${params.department}\nInterests: ${params.interests.join(', ') || 'Technology, Campus Innovation'}\nApproved Events:\n${JSON.stringify(list)}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recommendedEventIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          rationale: { type: Type.STRING },
        },
      },
      timeoutMs: 4500,
    });

    const parsed = safeJsonParse<{ recommendedEventIds: string[]; rationale: string }>(text, {
      recommendedEventIds: list.slice(0, 2).map((e) => e.id),
      rationale: 'Selected events aligned with your academic department.',
    });
    const validIds = new Set(list.map((e) => e.id));
    return {
      recommendedEventIds: (parsed.recommendedEventIds || []).filter((id) => validIds.has(id)),
      rationale: parsed.rationale,
      aiPowered: true,
    };
  } catch {
    return {
      recommendedEventIds: list.slice(0, 2).map((e) => e.id),
      rationale: 'Upcoming campus events open for registration.',
      aiPowered: false,
    };
  }
}

export interface LectureNotesResult {
  title: string;
  learningObjectives: string[];
  sections: Array<{ heading: string; keyPoints: string[]; example: string }>;
  summary: string;
  aiPowered: boolean;
}

export async function generateLectureNotesWithAI(params: {
  subject: string;
  topic: string;
  level: string;
  durationMinutes: number;
}): Promise<LectureNotesResult> {
  const ai = getClient();
  const fallback: LectureNotesResult = {
    title: `${params.subject}: ${params.topic}`,
    learningObjectives: [
      `Understand the core principles behind ${params.topic}`,
      `Analyze practical applications in ${params.subject}`,
      `Solve structured exercises suited for ${params.level} students`,
    ],
    sections: [
      {
        heading: '1. Foundations & Core Concepts',
        keyPoints: [
          `Definition and motivation of ${params.topic} in ${params.subject}`,
          'Key terminology, invariants, and structural trade-offs',
        ],
        example: `Walk through a canonical ${params.topic} case study in class.`,
      },
      {
        heading: '2. Implementation & Problem Solving',
        keyPoints: [
          'Step-by-step workflow and common edge cases',
          'Complexity, reliability, and performance considerations',
        ],
        example: `Live whiteboard exercise (~${Math.max(10, Math.round(params.durationMinutes / 3))} mins).`,
      },
    ],
    summary: `Structured ${params.durationMinutes}-minute lecture outline covering ${params.topic} for ${params.level} students.`,
    aiPowered: false,
  };

  if (!ai) return fallback;

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Generate structured college lecture notes.\nSubject: ${params.subject}\nTopic: ${params.topic}\nLevel: ${params.level}\nLecture Duration: ${params.durationMinutes} minutes`,
      systemInstruction:
        'You are an expert university professor assistant. Return strictly valid JSON matching the schema. Keep title concise (under 12 words). Provide 3-4 learningObjectives, 3-4 sections (each with heading, 2-4 keyPoints, and one concrete classroom example), and a 2-sentence summary.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        required: ['title', 'learningObjectives', 'sections', 'summary'],
        properties: {
          title: { type: Type.STRING, description: 'Short lecture title only, under 12 words.' },
          learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['heading', 'keyPoints', 'example'],
              properties: {
                heading: { type: Type.STRING },
                keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                example: { type: Type.STRING },
              },
            },
          },
          summary: { type: Type.STRING },
        },
      },
      timeoutMs: 10000,
    });

    const parsed = safeJsonParse<Omit<LectureNotesResult, 'aiPowered'>>(text, fallback);
    const hasStructuredSections = Array.isArray(parsed.sections) && parsed.sections.length > 0 && parsed.sections.every((s) => s.heading && Array.isArray(s.keyPoints));
    if (!hasStructuredSections) {
      return fallback;
    }
    const cleanTitle = parsed.title && parsed.title.length <= 140 ? parsed.title : fallback.title;
    return {
      title: cleanTitle,
      learningObjectives: parsed.learningObjectives?.length ? parsed.learningObjectives : fallback.learningObjectives,
      sections: parsed.sections,
      summary: parsed.summary || fallback.summary,
      aiPowered: true,
    };
  } catch (err) {
    console.warn('[Gemini] Lecture notes fallback:', (err as Error).message);
    return fallback;
  }
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizGenerationResult {
  title: string;
  questions: QuizQuestionItem[];
  aiPowered: boolean;
}

export async function generateQuizWithAI(params: {
  subject: string;
  topic: string;
  difficulty: string;
  questionCount: number;
}): Promise<QuizGenerationResult> {
  const ai = getClient();
  const count = Math.min(10, Math.max(2, params.questionCount));

  const fallback: QuizGenerationResult = {
    title: `${params.subject} Quiz — ${params.topic}`,
    questions: Array.from({ length: count }, (_, idx) => ({
      question: `Question ${idx + 1} (${params.difficulty}): Which statement best describes a core property of ${params.topic} in ${params.subject}?`,
      options: [
        `Fundamental principle #${idx + 1} governing ${params.topic}`,
        'Unrelated heuristic without formal guarantees',
        'Deprecated manual fallback method',
        'None of the above',
      ],
      correctIndex: 0,
      explanation: `Option A correctly captures the primary theoretical property of ${params.topic}.`,
    })),
    aiPowered: false,
  };

  if (!ai) return fallback;

  try {
    const { text } = await generateWithFallback(ai, {
      contents: `Create ${count} multiple-choice quiz questions.\nSubject: ${params.subject}\nTopic: ${params.topic}\nDifficulty: ${params.difficulty}`,
      systemInstruction:
        'Return strictly valid JSON matching the schema. Generate rigorous university-level MCQ questions with 4 distinct options each, the 0-based correctIndex (0..3), and a brief 1-sentence explanation.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        required: ['title', 'questions'],
        properties: {
          title: { type: Type.STRING, description: 'Short quiz title only, under 12 words.' },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['question', 'options', 'correctIndex', 'explanation'],
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
            },
          },
        },
      },
      timeoutMs: 11000,
    });

    const parsed = safeJsonParse<Omit<QuizGenerationResult, 'aiPowered'>>(text, fallback);
    if (!parsed.questions?.length) return fallback;
    const cleanTitle = parsed.title && parsed.title.length <= 140 ? parsed.title : fallback.title;
    return {
      title: cleanTitle,
      questions: parsed.questions.map((q) => ({
        question: q.question,
        options: Array.isArray(q.options) && q.options.length >= 2 ? q.options.slice(0, 4) : fallback.questions[0].options,
        correctIndex: typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
        explanation: q.explanation || '',
      })),
      aiPowered: true,
    };
  } catch (err) {
    console.warn('[Gemini] Quiz generation fallback:', (err as Error).message);
    return fallback;
  }
}

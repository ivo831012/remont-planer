// Разчита схема на имот с Claude: имена на стаите, площи, размери и местоположение.
// Supabase → Edge Functions → Deploy a new function → Via Editor → име: analyze-plan → постави кода → Deploy.
// Нужен е таен ключ: Edge Functions → Secrets → ANTHROPIC_API_KEY = ключ от console.anthropic.com
import Anthropic from 'npm:@anthropic-ai/sdk';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['rotation_deg', 'rooms'],
  properties: {
    rotation_deg: { type: 'number', description: 'Ъгъл, с който чертежът е завъртян спрямо хоризонталата (по часовника е положителен).' },
    rooms: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'area_m2', 'width_cm', 'depth_cm', 'box'],
        properties: {
          name: { type: 'string' },
          area_m2: { type: ['number', 'null'] },
          width_cm: { type: 'number', description: 'Вътрешен размер по дългата хоризонтална стена на чертежа, след изправяне.' },
          depth_cm: { type: 'number' },
          box: {
            type: 'object', additionalProperties: false, required: ['x0', 'y0', 'x1', 'y1'],
            description: 'Правоъгълник около стаята в изображението, като дял от ширината и височината (0 до 1).',
            properties: { x0: { type: 'number' }, y0: { type: 'number' }, x1: { type: 'number' }, y1: { type: 'number' } },
          },
        },
      },
    },
  },
};

const PROMPT = `Това е архитектурен план на жилище. Намери всяко помещение (стаи, кухня, баня, тоалетна, коридор, антре, килер, дрешник, балкон, тераса).
За всяко върни:
- name: името, както е написано на плана, на български (напр. „Дневна“, „Детска стая“). Ако няма име, дай подходящо.
- area_m2: площта, ако е написана на плана (напр. 29.60 m²), иначе null.
- width_cm и depth_cm: вътрешните размери в сантиметри. Използвай оразмерителните линии и числата на плана. Ако стаята не е правоъгълна, дай размерите на най-големия правоъгълник, който я описва, така че width_cm × depth_cm да е близо до площта.
- box: къде е стаята в изображението, като дял от ширината и височината (0 = ляво/горе, 1 = дясно/долу).
rotation_deg: колко е завъртян чертежът спрямо хоризонталата.
Не измисляй помещения, които ги няма. Не включвай озеленяване и площи извън жилището.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'Няма ANTHROPIC_API_KEY в Secrets на Supabase.' });
  try {
    const { image, media_type } = await req.json();
    if (typeof image !== 'string' || image.length > 7_000_000) return json({ error: 'Снимката е твърде голяма.' });
    const client = new Anthropic({ apiKey: key });
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: media_type || 'image/jpeg', data: image } },
          { type: 'text', text: PROMPT },
        ],
      }],
    } as any);
    if (res.stop_reason === 'refusal') return json({ error: 'Схемата не може да бъде разчетена. Очертай стаите ръчно.' });
    const text = res.content.find((b: any) => b.type === 'text') as any;
    if (!text) return json({ error: 'Няма отговор. Опитай пак.' });
    return json(JSON.parse(text.text));
  } catch (e) {
    const status = (e as any)?.status;
    if (status === 401) return json({ error: 'Ключът ANTHROPIC_API_KEY е невалиден.' });
    if (status === 429) return json({ error: 'Твърде много заявки. Опитай след минута.' });
    if (status === 400 && /credit/i.test(String((e as any)?.message))) return json({ error: 'Няма кредит в акаунта в console.anthropic.com.' });
    return json({ error: 'Разчитането не успя. Опитай пак или очертай стаите ръчно.' });
  }
});

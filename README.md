# Планер за ремонти

Скица на стаите в мащаб, бюджет, срокове за доставка и споделяне с майстори и приятели.

**Адрес:** https://ivo831012.github.io/remont-planer/

## Какво има
- Акаунти и отделни проекти за всеки човек; споделяне по линк (преглед, коментари или редакция, по желание без цени).
- 2D скица с влачене на мебели, врати и прозорци; 3D изглед.
- Импорт на схема на имота (снимка или PDF) с разпознаване на стаите и мащаб.
- Позиции с цена, количество (материалите се смятат от площта), линк към магазин, варианти за сравнение.
- Бюджет, свободно място, „готово до“ и сигнали (над бюджета, застъпване, мебел пред вратата, поевтиняване).
- График, списък за пазаруване по магазини, майстори и плащания, ток от уредите, снимки преди/след, експорт в Excel и PDF.

## Настройка (еднократно)
1. Supabase → SQL Editor → пусни `supabase/schema.sql`.
2. Supabase → Authentication → Sign In / Providers → Email → изключи „Confirm email“.
3. Supabase → Authentication → URL Configuration → Site URL: `https://ivo831012.github.io/remont-planer/`.
4. (По желание, за цени от линк) Supabase → Edge Functions → Deploy a new function → Via Editor → име `fetch-product` → постави `supabase/functions/fetch-product/index.ts`.

Връзката с базата е в `js/config.js`. Без нея приложението работи само в браузъра.
Няма build стъпка: библиотеките са във `vendor/`.

## AI разчитане на схеми (по желание)
За точни имена и размери от архитектурен план:
1. console.anthropic.com → API Keys → създай ключ (и зареди малко кредит; един план струва няколко цента).
2. Supabase → Edge Functions → Secrets → добави `ANTHROPIC_API_KEY`.
3. Supabase → Edge Functions → Deploy a new function → Via Editor → име `analyze-plan` → постави `supabase/functions/analyze-plan/index.ts`.

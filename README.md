# Movie Library — Netflix لأفلامك اللي على جهازك

سكيل لـ [Claude Code](https://claude.com/claude-code) بتحوّل فولدر الأفلام (والمسلسلات لو عندك) لموقع شبه Netflix بيشتغل على جهازك.
فيه تقييمات IMDb، والبوسترات، وصور الممثلين، وفلاتر بالنوع والتقييم والمدة، ومشغّل فيديو.
وتقدر تتفرج من الموبايل أو التلفزيون لو على نفس الواي فاي.

## التركيب، بأمر واحد

**الطريقة 1: PowerShell** (الأسهل)
```powershell
irm https://raw.githubusercontent.com/Abdullah-Alsayed/movie-library-skill/main/install.ps1 | iex
```

**الطريقة 2: من جوه Claude Code** (كـ plugin)
```
/plugin marketplace add Abdullah-Alsayed/movie-library-skill
/plugin install movie-library@movie-library
```

**الطريقة 3: npx**
```
npx skills add Abdullah-Alsayed/movie-library-skill
```

## التشغيل

افتح Claude Code واكتب:
```
/movie-library
```
أو اكتب بس: "اعملّي مكتبة أفلام زي Netflix للأفلام اللي عندي".
هيسألك فولدر الأفلام والمسلسلات فين، وبعدين يعمل كل حاجة لوحده ويفتحلك الموقع.

## محتاج إيه

- ويندوز
- [Node.js](https://nodejs.org) (نسخة LTS)
- إنترنت أول مرة بس، علشان يجيب بيانات IMDb. أول مرة بتاخد حوالي 5 دقايق.

## الاستخدام بعد كده

- **تفتح المكتبة:** دبل كليك على `_system\Movies.vbs` جوه فولدر الأفلام. اعمله اختصار على الديسكتوب.
- **تقفلها:** `_system\stop-server.bat`
- **ضفت أفلام جديدة:** `_system\update-movies.bat` وبعدين Ctrl+F5 في المتصفح.
- **تتفرج من الموبايل:** شغّل `_system\start-server.bat` وافتح العنوان اللي بيكتبه من الموبايل وهو على نفس الواي فاي.
- **فيلم مش راضي يشتغل** (غالباً mkv): افتحه بـ VLC.

## تنظيم الفولدرات (اختياري)

- اسم الفولدر الرئيسي بيبقى النوع، زي `Action\` و`Comedy\`.
- أي حاجة جوه `Adult 18+` بتستخبى لحد ما تفتح زرار 18+.
- المسلسلات: كل مسلسل في فولدر لوحده، والحلقات بأسماء فيها `S01E02` أو "الحلقة 2".

# MDuPDF - AI Powered Markdown to PDF

**MDuPDF**, Markdown belgelerinizi yapay zeka desteğiyle stilize eden ve yüksek kaliteli PDF'lere dönüştüren modern bir web uygulamasıdır.

🚀 **Canlı Demo:** [mdupdf.netlify.app](https://mdupdf.netlify.app/)

---

## ✨ Özellikler

- **Kendi anahtarınla AI (BYOK):** Hiçbir sunucu anahtarı yok. Her kullanıcı kendi API anahtarını girer; anahtar yalnızca kendi tarayıcısında saklanır.
- **Çoklu sağlayıcı:** Google Gemini **ve** [OI]-uyumlu her endpoint ([OI], OpenRouter, Azure, Ollama, LM Studio, vLLM, ...).
- **Canlı A4 önizleme:** Yazarken anlık PDF görünümü, %50–%200 arası yakınlaştırma (butonlar, `Ctrl/Alt + +/-/0`, `Ctrl + tekerlek`).
- **Her şeyden içe aktarma:** Blog yazısı bağlantısı, PDF bağlantısı, Markdown bağlantısı veya yerel PDF/Markdown dosyası — tek tıkla editöre Markdown olarak gelir.
- **Yüksek kaliteli export:** Tablolar, Mermaid diyagramları ve LaTeX formülleriyle kusursuz PDF.
- **Karanlık mod**, mobil uyumlu düzen, otomatik kaydetme (localStorage).
- **Canlı ortak düzenleme (opsiyonel):** Belgeyi paylaştığında tahmin edilemez bir gizli bağlantı üretilir; o bağlantıyı açan herkes aynı belgeyi **gerçek zamanlı** düzenler — karakter kaybı olmadan (Yjs CRDT), kim düzenlediği görünür. Kurulum için `docs/project-context.md` → *Collaboration deployment*.

## 🛠️ Kurulum

```bash
git clone git@github.com:yunusgungor/markdown-ai-pdf-converter.git
cd markdown-ai-pdf-converter
npm install
npm run dev
```

**API anahtarı gerekmez.** Uygulama açıldığında sağ üstteki 🔑 **AI Sağlayıcısı** düğmesine tıklayıp kendi anahtarınızı girin:

| Sağlayıcı | Base URL | Örnek model |
|---|---|---|
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| [OI] | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `anthropic/[1m]` |
| Ollama (yerel) | `http://localhost:11434/v1` | `llama3.2` |

> **Not:** Tarayıcıdan doğrudan çağrı yapıldığı için sağlayıcının CORS izinleri geçerlidir. Gemini ve [OI] buna izin verir; bazı yerel sunucularda `OLLAMA_ORIGINS=*` benzeri bir ayar gerekebilir. `Test et` düğmesi bağlantıyı doğrular.

Anahtarsız da çalışır: PDF export tamamen yerel düzende üretilir, AI yalnızca iyileştirme yapar.

## 🚀 Yayınlama (Netlify)

- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- **Environment Variable:** gerekmiyor (BYOK).

## 🧪 Geliştirme

```bash
npm run test:run   # birim testleri
npm run lint
npm run build
```

---

**Geliştirici:** [Yunus Güngör](https://github.com/yunusgungor)  
**Lisans:** MIT

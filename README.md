# Time Display

Relógio digital em tela cheia com clima (Open-Meteo), para usar no celular apoiado em um suporte.
Duas versões:
- **PWA** (`docs/`): HTML/JS puro, instala pelo Chrome. Recomendada.
- **App Expo** (raiz): versão nativa Android, gera APK via EAS.

## PWA: publicar e instalar
1. No GitHub: Settings → Pages → Source: *Deploy from a branch* → branch escolhida, pasta `/docs`.
2. No celular, abra `https://<usuario>.github.io/time-display/` no Chrome.
3. Permita a localização, depois menu ⋮ → *Instalar app* (ou *Adicionar à tela inicial*).
4. Abra pelo ícone: roda em tela cheia e mantém a tela ligada.

Teste local: `cd docs && python3 -m http.server 8000` (geolocalização exige HTTPS ou localhost).

## App Expo

## Recursos
- Hora grande, data em PT-BR, retrato e paisagem
- Tela sempre ligada, barra de status e navegação escondidas
- Clima por GPS (precisão baixa), atualizado a cada 15 min
- Deslocamento leve a cada minuto contra burn-in em OLED

## Rodar em desenvolvimento
```bash
npm install
npx expo start   # abra no app Expo Go do celular
```

## Gerar o APK para instalar
Precisa de conta gratuita em expo.dev.
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
Ao terminar, o EAS mostra um link/QR com o `.apk`. Baixe no celular e instale
(permita "instalar apps desconhecidos" para o navegador).

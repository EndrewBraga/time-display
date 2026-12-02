# Time Display

Relógio digital em tela cheia com clima (Open-Meteo), para usar no celular apoiado em um suporte.
Android, Expo / React Native. Sem servidor: tudo roda no aparelho.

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

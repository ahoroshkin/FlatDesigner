#!/bin/zsh
cd -- "${0:A:h}" || exit 1
if ! command -v node >/dev/null; then
  echo 'Установите Node.js 20 или новее.'
  read -k 1 '?Нажмите любую клавишу для выхода.'
  exit 1
fi
print 'Обмерка — шлюз гибридного автопланировщика'
print '1. Gemini (собственный API-ключ)'
print '2. Локальный Ollama / настроенный совместимый API'
read 'choice?Выберите 1 или 2: '
if [[ "$choice" == 1 ]]; then
  read -s 'GEMINI_API_KEY?Введите API-ключ Gemini (не отображается): '
  echo
  export GEMINI_API_KEY
elif [[ "$choice" != 2 ]]; then
  exit 1
fi
node server.mjs
unset GEMINI_API_KEY

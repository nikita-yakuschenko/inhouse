#!/usr/bin/env bash
set -euo pipefail

STAND_HOST="smartcut.local01"
STAND_IP="192.168.18.104"
CERT_URL="https://${STAND_HOST}/dev01-ca.crt"
CERT_PATH="/tmp/dev01-ca.crt"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Этот скрипт предназначен для macOS (Darwin)."
  exit 1
fi

if grep -qE "^[[:space:]]*192\.168\.18\.104[[:space:]]+smartcut\.local01([[:space:]]|$)" /etc/hosts; then
  echo "Запись ${STAND_IP} ${STAND_HOST} уже есть в /etc/hosts."
else
  echo "Добавляю ${STAND_IP} ${STAND_HOST} в /etc/hosts (нужен пароль администратора)."
  echo "${STAND_IP} ${STAND_HOST}" | sudo tee -a /etc/hosts >/dev/null
fi

echo "Скачиваю сертификат с ${CERT_URL}…"
if ! curl -ks "$CERT_URL" -o "$CERT_PATH" || [ ! -s "$CERT_PATH" ]; then
  echo "Имя ещё не резолвится, скачиваю напрямую с ${STAND_IP}."
  curl -ks --resolve "${STAND_HOST}:443:${STAND_IP}" "$CERT_URL" -o "$CERT_PATH"
fi

if [ ! -s "$CERT_PATH" ]; then
  echo "Не удалось скачать сертификат с ${STAND_HOST}."
  exit 1
fi

echo "Проверяю, что скачался именно сертификат…"
if ! grep -q "BEGIN CERTIFICATE" "$CERT_PATH"; then
  echo "Стенд вернул не сертификат — проверьте, что открывается https://smartcut.local01"
  exit 1
fi

echo "Добавляю сертификат в доверенные (нужен пароль администратора)…"
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain "$CERT_PATH"

echo "Сбрасываю кэш имён…"
sudo dscacheutil -flushcache
sudo killall -HUP mDNSResponder || true

echo "Готово: стенд ${STAND_HOST} доступен по HTTPS."
open "https://${STAND_HOST}"

import { NextResponse } from "next/server";

/**
 * Установка локального приложения: Битрикс24 присылает ONAPPINSTALL.
 * Отвечаем 200 с пустым телом, ключи и токены установки не сохраняем.
 */
export async function POST() {
  return new NextResponse(null, { status: 200 });
}

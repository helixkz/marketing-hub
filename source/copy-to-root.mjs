// После сборки кладёт готовый сайт в корень репозитория (на уровень выше папки source).
// config.js в корне не трогаем — там ключи базы.
import { cpSync } from 'node:fs';
cpSync('dist/index.html', '../index.html');
cpSync('dist/img', '../img', { recursive: true });
cpSync('dist/manifest.webmanifest', '../manifest.webmanifest');
cpSync('dist/sw.js', '../sw.js');
console.log('Готово: index.html и img/ обновлены в корне репозитория');

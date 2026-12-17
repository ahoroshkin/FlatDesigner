# Массовый импорт мебели — 18.12.2026

## Доступ и ограничения
- Лемана: https://developers.lemanapro.ru/api_b2b/ и https://developers.lemanapro.ru/b2b-authorization/ — Client Credentials, GET /b2bintegration-products/v1/products, regionId/page/perPage (до 1500). Документированный ответ products[], productItem, productName, productUrl, categories.categoryName, productParams[]. Не использовать productDimensions без подтверждения порядка осей, единиц и того, что это не упаковка. productBrand не равнозначен производителю. Цены отдельно: /b2bintegration/sale-prices/v1/sales-prices, retailPrice=true; соединение цен по SKU ещё не реализовано. Получить доступ и ID СПб у b2b_integration@lemanapro.ru.
- Hoff: https://advcake.com/lp/hoff/ и https://support.advcake.com/docs/api/publisher-api/ — список общих фидов GET https://api.advcake.com/common-feeds с API-key и offer_id. Выбрать разрешённый YML либо CSV. Проверить наличие vendorCode (не путать offer ID с артикулом Hoff), параметров габаритов и региональных цен. Условия https://hoff.ru/legal/rules/ пункты 3.4, 3.10 требуют согласования использования материалов. Партнёрский доступ сам по себе не доказывает разрешение на каталог планировщика.
- Структурированные данные веб-карточек: фактическая структура JSON-LD/внутреннего API не подтверждена; обход карточек не реализован. Карточки не заменяют разрешение на массовое использование.
- Альтернатива: запросить структурированные дилерские прайсы и технические каталоги производителей, например Мебельсон (https://mebelsonb2b.ru/kuhni-optom). Геометрию производителя связывать с магазином только по подтверждённым артикулам/вариантам. Не приписывать производителю цену или наличие Hoff/Лемана. Дополнительный поставщик требует согласования.
- Для получения разрешённых данных Лемана также проверить партнёрскую программу Admitad: https://www.admitad.ru/store/offers/lemana-pro/ ; наличие доступного товарного фида и состав характеристик не подтверждены.

## Запуск (локально, Python 3, без сторонних библиотек)
Хранить исходники выгрузок, секреты и staging вне репозитория, например в отдельном приватном каталоге. Установить переменные окружения LEMANA_CLIENT_ID / LEMANA_CLIENT_SECRET или ADVCAKE_API_KEY / HOFF_FEED_URL из выданных данных; не передавать секреты в чат/коммиты. Параметры --region-id и --offer-id заменить согласованными числовыми значениями. --authorized означает фактически полученное разрешение, а не технический обход.

```bash
python3 tools/download-furniture-feed.py --authorized --output "$HOME/private-catalog/lemana.json" lemana --region-id REGION_ID --pages 1 --per-page 100
python3 tools/download-furniture-feed.py --authorized --output "$HOME/private-catalog/feeds.json" hoff-list --offer-id OFFER_ID
python3 tools/download-furniture-feed.py --authorized --output "$HOME/private-catalog/hoff.yml" hoff-feed
```

Первая страница Лемана может не содержать кухни; после анализа категорий использовать согласованные пределы --start-page/--pages. API не документирует фильтрацию по категории в данном методе. Скачать фид Hoff по выданному конечному HTTPS URL (редиректы отключены). При 429/ошибке остановиться и согласовать лимиты. Список фидов может содержать подписанные URL, не публиковать его.

Скопировать нужный tools/furniture-mapping-*.example.json в приватный каталог, заполнить source_date фактической датой выгрузки, category_map точными категориями (kmod/kmodw/kpen), поля width/depth/height и единицы по реальному образцу. Шаблоны намеренно не готовы к импорту: пустые категории и размеры не позволяют угадать характеристики. Для XML ключ параметра имеет форму param:Название, для Лемана — тот же префикс из productParams. CSV ожидает UTF-8 и запятую; другой диалект нужно адаптировать. Цена/наличие только при подтверждённом регионе и актуальности; image.url всегда null до согласования прав.

```bash
python3 tools/import-furniture-feed.py --authorized --vendor hoff --input "$HOME/private-catalog/hoff.yml" --mapping "$HOME/private-catalog/hoff-map.json" --existing catalog/hoff.json --output "$HOME/private-catalog/hoff-stage.json" --limit 100
python3 tools/test-import-furniture-feed.py -v
```

Выход: отдельный JSON schemaVersion=1 и статистика причин исключения/неполноты в stdout. Не заменяет catalog/hoff.json или lemanapro.json. Перед объединением проверить соответствие артикула карточке, единицы и вид габаритов, комплектацию и права. Скрипт проверяет формат SKU и официальный домен, но не сетевую доступность карточки и не семантическое соответствие SKU. Существующие записи пропускаются (обновление цен/товаров не реализовано). После сверки объединить проверенные записи по ID в соответствующем файле ветки; не переносить тестовые записи.

## Проверка
Локально выполнены 3 unittest-теста, все OK (106 входных синтетических записей, 98 уникальных новых, включая исключение конфликтующих дубликатов, существующего ID и некорректных записей; лимит 50, чтение XML/CSV/JSON). Git blob SHA импортёра 030d42f56d8fb2052d80283304e2cf0ca0196278 и теста 28ca4ad60c0eaa166be3729657ff3c5decf654e8 совпали с локальными файлами. Сетевой загрузчик не проверен с реальными учётными данными. Фактический импорт 50–100 новых SKU не выполнен: доступ и разрешения не получены. Каталог остаётся 7 записей Hoff (требуют окончательной сверки) и 1 черновик Лемана. Основной код, main, сайт и планы не менялись.

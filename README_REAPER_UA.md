# Ladder-37 Studio VST3 (Windows & macOS) для REAPER

Повний вихідний проєкт **JUCE 8 + CMake (C++20)** із повним студійним інтерфейсом:
- 3 осцилятори PolyBLEP + Sub + White/Pink шум, LFO, режими Poly/Mono/Legato/Unison, MPE (±12/24/48 st, Slide CC74, Pressure).
- ZDF 4-Pole Ladder фільтр (12/24 dB/oct) з осцилографом і графіком АЧХ у реальному часі.
- 9 темних та кіберпанк ударних лупів (Sub Kick, Dark Snare, Dust Hat, Metal Perc, фільтр «Темрява», ревербератор «Простір»).
- 16-кроковий секвенсор із синхронізацією BPM з DAW, банк вбудованих пресетів, MIDI Learn і блакитна індикація активної MIDI CC автоматизації.
- Екранна клавіатура з підтримкою цифр **1–0** (1 = До, 2 = Ре, ..., 0 = Мі+1) та чистим кодуванням українського тексту.

## Швидка збірка через GitHub Actions
1. Завантажте проєкт на GitHub (або замініть 6 файлів у папці `Source/` та `CMakeLists.txt` у корені наявного репозиторію).
2. У вкладці **Actions** дочекайтеся завершення збірки та завантажте артефакт для Windows або macOS.
3. Скопіюйте **папку** `Ladder-37 Studio.vst3` у:
   - Windows: `C:\Program Files\Common Files\VST3\`
   - macOS: `~/Library/Audio/Plug-Ins/VST3/`
4. Перезапустіть REAPER або виконайте *Options -> Preferences -> Plug-ins -> VST -> Re-scan*.

## Локальна збірка (Windows / Visual Studio 2022)
```powershell
cmake -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Release --target Ladder37Studio_VST3 --parallel
```

import { FACTORY_PRESETS, PARAMETER_DESCRIPTORS } from '../data/presets';
import { MidiCcMap, Preset, SequencerState, SynthParams } from '../types/synth';
import { createZipBlob, ZipEntryInput } from '../utils/zipBuilder';
import { buildLadderDspH, buildMpeVoiceH } from './dspSources';
import { buildEditorCpp, buildEditorH } from './editorSources';
import { buildProcessorCpp, buildProcessorH } from './processorSources';

export interface GeneratedVst3File {
  path: string;
  label: string;
  language: 'cmake' | 'cpp' | 'yaml' | 'markdown';
  content: string;
}

export function generateJuceVst3Files(
  params: SynthParams,
  ccMap: MidiCcMap,
  sequencer: SequencerState,
  presets: Preset[] = FACTORY_PRESETS
): GeneratedVst3File[] {
  const cmakeLists = `cmake_minimum_required(VERSION 3.22)
project(Ladder37Studio VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Static Windows runtime (no separate VC++ Redistributable needed) and UTF-8 for Ukrainian labels
if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    add_compile_options(/utf-8)
endif()

# Universal macOS build (Apple Silicon arm64 + Intel x86_64)
if(APPLE)
    set(CMAKE_OSX_ARCHITECTURES "arm64;x86_64" CACHE STRING "Build architectures for macOS" FORCE)
    set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "Minimum macOS deployment version" FORCE)
endif()

include(FetchContent)
FetchContent_Declare(
    JUCE
    GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
    GIT_TAG 8.0.4
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(JUCE)

juce_add_plugin(Ladder37Studio
    COMPANY_NAME "Ladder37 Audio"
    PLUGIN_MANUFACTURER_CODE L37A
    PLUGIN_CODE L37M
    FORMATS VST3 Standalone
    PRODUCT_NAME "Ladder-37 Studio"
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    EDITOR_WANTS_KEYBOARD_FOCUS TRUE
    COPY_PLUGIN_AFTER_BUILD FALSE
    VST3_CATEGORIES "Instrument|Synth"
)

target_sources(Ladder37Studio
    PRIVATE
        Source/PluginProcessor.cpp
        Source/PluginProcessor.h
        Source/PluginEditor.cpp
        Source/PluginEditor.h
        Source/LadderFilterDSP.h
        Source/MPESynthVoice.h
)

target_compile_definitions(Ladder37Studio
    PUBLIC
        JUCE_WEB_BROWSER=0
        JUCE_USE_CURL=0
        JUCE_VST3_CAN_REPLACE_VST2=0
        JUCE_DISPLAY_SPLASH_SCREEN=0
)

target_link_libraries(Ladder37Studio
    PRIVATE
        juce::juce_audio_utils
        juce::juce_dsp
    PUBLIC
        juce::juce_recommended_config_flags
        juce::juce_recommended_lto_flags
        juce::juce_recommended_warning_flags
)
`;

  const ghWorkflow = `name: Build VST3 (Windows & macOS Universal)

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    strategy:
      fail-fast: false
      matrix:
        os: [windows-latest, macos-latest]
    runs-on: \${{ matrix.os }}

    steps:
      - uses: actions/checkout@v4

      - name: Configure CMake (VST3)
        run: cmake -B build -DCMAKE_BUILD_TYPE=Release

      - name: Build VST3 Plugin
        run: cmake --build build --config Release --target Ladder37Studio_VST3 --parallel

      - name: Upload VST3 Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Ladder37Studio-VST3-\${{ matrix.os }}
          path: build/Ladder37Studio_artefacts/Release/VST3/
`;

  const readmeUa = `# Ladder-37 Studio VST3 (Windows & macOS) для REAPER

Повний вихідний проєкт **JUCE 8 + CMake (C++20)** із повним студійним інтерфейсом:
- 3 осцилятори PolyBLEP + Sub + White/Pink шум, LFO, режими Poly/Mono/Legato/Unison, MPE (±12/24/48 st, Slide CC74, Pressure).
- ZDF 4-Pole Ladder фільтр (12/24 dB/oct) з осцилографом і графіком АЧХ у реальному часі.
- 9 темних та кіберпанк ударних лупів (Sub Kick, Dark Snare, Dust Hat, Metal Perc, фільтр «Темрява», ревербератор «Простір»).
- 16-кроковий секвенсор із синхронізацією BPM з DAW, банк вбудованих пресетів, MIDI Learn і блакитна індикація активної MIDI CC автоматизації.
- Екранна клавіатура з підтримкою цифр **1–0** (1 = До, 2 = Ре, ..., 0 = Мі+1) та чистим кодуванням українського тексту.

## Швидка збірка через GitHub Actions
1. Завантажте проєкт на GitHub (або замініть 6 файлів у папці \`Source/\` та \`CMakeLists.txt\` у корені наявного репозиторію).
2. У вкладці **Actions** дочекайтеся завершення збірки та завантажте артефакт для Windows або macOS.
3. Скопіюйте **папку** \`Ladder-37 Studio.vst3\` у:
   - Windows: \`C:\\Program Files\\Common Files\\VST3\\\`
   - macOS: \`~/Library/Audio/Plug-Ins/VST3/\`
4. Перезапустіть REAPER або виконайте *Options -> Preferences -> Plug-ins -> VST -> Re-scan*.

## Локальна збірка (Windows / Visual Studio 2022)
\`\`\`powershell
cmake -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Release --target Ladder37Studio_VST3 --parallel
\`\`\`
`;

  return [
    { path: 'CMakeLists.txt', label: 'CMakeLists.txt', language: 'cmake', content: cmakeLists },
    { path: 'Source/LadderFilterDSP.h', label: 'LadderFilterDSP.h', language: 'cpp', content: buildLadderDspH() },
    { path: 'Source/MPESynthVoice.h', label: 'MPESynthVoice.h', language: 'cpp', content: buildMpeVoiceH() },
    { path: 'Source/PluginProcessor.h', label: 'PluginProcessor.h', language: 'cpp', content: buildProcessorH() },
    { path: 'Source/PluginProcessor.cpp', label: 'PluginProcessor.cpp', language: 'cpp', content: buildProcessorCpp(params, ccMap, sequencer, presets) },
    { path: 'Source/PluginEditor.h', label: 'PluginEditor.h', language: 'cpp', content: buildEditorH() },
    { path: 'Source/PluginEditor.cpp', label: 'PluginEditor.cpp', language: 'cpp', content: buildEditorCpp() },
    { path: '.github/workflows/build-vst3.yml', label: 'build-vst3.yml', language: 'yaml', content: ghWorkflow },
    { path: 'README_REAPER_UA.md', label: 'README_REAPER_UA.md', language: 'markdown', content: readmeUa },
  ];
}

export function exportVst3ProjectZip(
  params: SynthParams,
  ccMap: MidiCcMap,
  sequencer: SequencerState,
  presets: Preset[] = FACTORY_PRESETS
): void {
  const files = generateJuceVst3Files(params, ccMap, sequencer, presets);
  const entries: ZipEntryInput[] = files.map((file) => ({
    path: `Ladder37Studio-VST3/${file.path}`,
    content: file.content,
  }));
  const blob = createZipBlob(entries);
  triggerBlobDownload(blob, 'Ladder37Studio-VST3-Windows-macOS.zip');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Generates a genuine REAPER Preset Library (.RPL) file compatible with REAPER FX Preset Browser
export function exportReaperPresetBank(presets: Preset[]): void {
  const presetNodes = presets
    .map((preset) => {
      const xmlState = `<Ladder37State>${PARAMETER_DESCRIPTORS.map(
        (d) => `<PARAM id="${d.vstId}" value="${Number(preset.params[d.key]).toFixed(4)}"/>`
      ).join('')}</Ladder37State>`;
      const base64State = btoa(unescape(encodeURIComponent(xmlState)));
      return `  <PRESET NAME="${escapeXml(preset.name)} [${escapeXml(preset.category)}]">
    ${base64State}
  </PRESET>`;
    })
    .join('\n');

  const rplContent = `<REAPER_PRESET_LIBRARY "VST3: Ladder-37 Studio (Ladder37 Audio)">
${presetNodes}
</REAPER_PRESET_LIBRARY>
`;
  const blob = new Blob([rplContent], { type: 'application/xml;charset=utf-8' });
  triggerBlobDownload(blob, 'Ladder37Studio-Reaper-Bank.RPL');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

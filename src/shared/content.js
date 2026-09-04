// Static text content transcribed from the original Dashboard, LanguageMetricsPanel,
// and TerminologyPanel. Functions take the speech-language index (0..6) and
// return text for the current UI language via i18n helpers.

import { L, isJapanese, isChinese } from './i18n.js';

/** Speech languages selectable on the Language metrics tab. */
export const LANGUAGE_NAMES = ['ENGLISH', '日本語 / JAPANESE', '普通话 / MANDARIN', 'УКРАЇНСЬКА', 'РУССКИЙ', '한국어 / KOREAN', 'ESPAÑOL'];

/** T(en, ja, zh): three-way text used by parts of the original that stopped at Chinese. */
export const T = (en, ja, zh) => (isChinese() ? zh : isJapanese() ? ja : en);

// ---------------------------------------------------------------------------
// Training drills (Dashboard)
// ---------------------------------------------------------------------------
export const DRILLS = [
  { name: 'PITCH LOCK', prompt: 'Hold: me — may — me', instruction: '5 REPS · Hold one pitch for 4 seconds. Keep the trace narrow.', jaName: 'ピッチ固定', jaPrompt: 'ミー — メイ — ミー', jaInstruction: '5回 · 4秒間同じ高さを維持。軌跡を細く保つ。' },
  { name: 'CONTROLLED GLIDE', prompt: 'one → two → three → two → one', instruction: '4 REPS · Glide up and return without jumps or breaks.', jaName: 'コントロール・グライド', jaPrompt: 'いち → に → さん → に → いち', jaInstruction: '4回 · 音切れせず滑らかに上昇して戻る。' },
  { name: 'RANGE CONTROL', prompt: 'Ready. Set. Execute.', instruction: '5 REPS · Start centered, rise on SET, return on EXECUTE.', jaName: 'レンジ制御', jaPrompt: '準備。セット。実行。', jaInstruction: '5回 · 中央から開始、セットで上昇、実行で戻す。' },
  { name: 'SPECTRAL FOCUS', prompt: 'Key — keen — keep — clean', instruction: '4 REPS · Keep pitch stable while increasing spectral brightness.', jaName: 'スペクトル集中', jaPrompt: 'キー・キーン・キープ・クリーン', jaInstruction: '4回 · ピッチを固定しながらスペクトル輝度を上げる。' },
  { name: 'FORMANT CONTROL', prompt: 'ah — ee — oo', instruction: '3 REPS · Hold pitch and level steady. Compare F1–F3 only on the same sustained vowel.', jaName: 'フォルマント制御', jaPrompt: 'アー — イー — ウー', jaInstruction: '3回 · ピッチと音量を固定し、同じ持続母音でF1–F3を比較。' },
  { name: 'CONTOUR MATCH', prompt: 'Maybe we can meet a little later?', instruction: '3 REPS · Reproduce the same pitch contour on every pass.', jaName: '輪郭再現', jaPrompt: 'あとで、少しお話ししませんか？', jaInstruction: '3回 · 毎回同じピッチ輪郭を再現する。' },
  { name: 'TRANSFER TEST', prompt: 'Give a 20-second status update.', instruction: '2 REPS · Maintain your trained setup through unscripted speech.', jaName: '実戦転移', jaPrompt: '20秒で状況を説明する。', jaInstruction: '2回 · 自由発話でもトレーニング設定を維持する。' },
];

export const SAFETY_QUOTE = '"I hated every minute of training, but I said, \'Don\'t quit. Suffer now and live the rest of your life as a champion.\'" — Muhammad Ali';

// ---------------------------------------------------------------------------
// Language metrics
// ---------------------------------------------------------------------------
export function languageHeading(language) {
  switch (language) {
    case 1: return T('JAPANESE // PITCH ACCENT + MORA', '日本語 // ピッチアクセント + モーラ', '日语 // 音高重音 + 音拍');
    case 2: return T('MANDARIN // LEXICAL TONE + INTONATION', '中国語 // 語彙声調 + イントネーション', '普通话 // 词汇声调 + 语调');
    case 3: return T('UKRAINIAN // FREE STRESS + INTONATION', 'ウクライナ語 // 自由強勢 + イントネーション', '乌克兰语 // 自由重音 + 语调');
    case 4: return T('RUSSIAN // FREE STRESS + INTONATION', 'ロシア語 // 自由強勢 + イントネーション', '俄语 // 自由重音 + 语调');
    case 5: return T('KOREAN // ACCENTUAL PHRASE + BOUNDARIES', '韓国語 // アクセント句 + 境界', '韩语 // 韵律短语 + 边界');
    case 6: return T('SPANISH // LEXICAL STRESS + INTONATION', 'スペイン語 // 語強勢 + イントネーション', '西班牙语 // 词重音 + 语调');
    default: return T('ENGLISH // STRESS + INTONATION', '英語 // 強勢 + イントネーション', '英语 // 重音 + 语调');
  }
}

export function languageSummary(language) {
  const ja = isJapanese();
  if (language >= 3) {
    switch (language) {
      case 3: return 'Tracks stress contrast, vowel integrity, phrase movement, and source consistency.';
      case 4: return 'Tracks mobile stress, reduction contrast, phrase movement, and source consistency.';
      case 5: return 'Tracks Accentual Phrase contours, boundary movement, focus, and source consistency.';
      default: return 'Tracks lexical-stress contrast, syllable timing, final contours, and source consistency.';
    }
  }
  if (language === 2) return T('Tracks tone-contour motion, range, neutral-tone context, and source consistency.', '声調輪郭、音域、軽声の文脈、音源一貫性を追跡。', '追踪声调曲线、音域、轻声语境和声源一致性。');
  if (language === 1) return ja ? '語彙的な高低パターン、モーラタイミング、アクセント下降を重視。' : 'Prioritizes lexical high/low patterns, mora timing, and accent drops.';
  return ja ? 'ピッチ、長さ、音量、句レベルの焦点を組み合わせて強勢を形成。' : 'Combines pitch, duration, level, and phrase-level focus to form prominence.';
}

export function languageExplanation(language) {
  const ja = isJapanese();
  if (language >= 3) return 'The live indicators combine F0 movement, span, level variation, stability, and source-quality proxies. Exact stress, syllable, segment, or phrase-boundary scoring requires transcript alignment.';
  if (language === 2) return T('Combines local F0 direction, pitch span, and periodicity as microphone-only proxies for Mandarin tone-contour control. Exact tone labels, neutral tone, and sandhi scoring require syllable/transcript alignment.', '局所F0方向、ピッチ幅、周期性を中国語声調輪郭のマイクのみの代理指標として統合。正確な声調、軽声、変調の採点には音節・テキスト整列が必要です。', '结合局部F0方向、音高跨度和周期性，作为普通话声调曲线控制的麦克风代理指标。精确的声调、轻声及变调评分仍需音节与文本对齐。');
  if (language === 1) return ja ? 'F0の局所変化、30秒ピッチ幅、安定度を日本語の高低制御の代理指標として統合。ウェイト、フライ、輝度は音源品質として別に加味します。正確なアクセント下降位置とモーラ長にはテキスト整列が必要です。' : 'Combines local F0 movement, 30-second span, and stability as proxies for Japanese high/low control. Weight, fry, and brightness contribute as source-quality context. Exact accent-drop location and mora timing still require transcript alignment.';
  return ja ? 'ピッチ幅、局所F0変化、音量変動を英語の卓立度とイントネーションの代理指標として統合。ウェイト、フライ、輝度は音源品質として加味します。正確な強勢語の特定にはテキスト整列が必要です。' : 'Combines pitch span, local F0 movement, and level variation as proxies for English prominence and intonation. Weight, fry, and brightness add source-quality context. Identifying the exact stressed word still requires transcript alignment.';
}

/** Numbered "information reference" items for a speech language. */
export function languageContent(language) {
  const ja = isJapanese(), zh = isChinese();
  const item = (title, body) => ({ title, body });
  if (language === 3) return [item('Free lexical stress', 'Stress can occur on different syllables and distinguish forms; track F0, duration, and level contrast.'), item('Vowel integrity', 'Compare clarity and duration in stressed versus unstressed vowels without assuming English-style reduction.'), item('Phrase accent', 'Track pitch events that mark focus and information structure across the phrase.'), item('Boundary movement', 'Measure phrase-final F0 direction, reset, and final lengthening.'), item('Rhythmic control', 'Track spacing and duration contrast across syllables and stress groups.')];
  if (language === 4) return [item('Mobile lexical stress', 'Stress position can shift across word forms; track combined F0, duration, and level prominence.'), item('Unstressed reduction', 'Russian unstressed vowels commonly reduce; accurate scoring needs vowel and stress alignment.'), item('Focus prominence', 'Track localized expansion in pitch and level around contrastive or new information.'), item('Boundary tones', 'Measure phrase-final direction, declination, and pitch reset.'), item('Rhythmic grouping', 'Track timing around stressed syllables and intervening unstressed material.')];
  if (language === 5) return [item('Accentual Phrase contour', 'Track AP-level high/low patterns rather than treating Korean as a lexical-stress language.'), item('AP-initial tone', 'Initial F0 can depend on the laryngeal properties of the first consonant.'), item('Focus and dephrasing', 'Focus can expand local cues and restructure or compress following Accentual Phrases.'), item('Intonational Phrase boundary', 'Track boundary tones, final lengthening, and pitch reset at major phrase edges.'), item('Segment–F0 interaction', 'Interpret F0 with care because consonant category can strongly perturb following-vowel pitch.')];
  if (language === 6) return [item('Lexical stress', 'Spanish stress is contrastive; track F0, duration, and intensity across neighboring syllables.'), item('Syllable timing', 'Track syllable-duration regularity without forcing an English stress-timed rhythm.'), item('Prenuclear peaks', 'Measure early pitch rises and peak alignment around stressed syllables.'), item('Nuclear accent', 'Track the final prominent pitch event and its alignment with the stressed syllable.'), item('Sentence-final contour', 'Compare final F0 shapes for statements, questions, continuation, and regional varieties.')];
  if (language === 2) return zh
    ? [item('第一声（阴平）', '高而平；重点追踪音节内F0是否保持平稳。'), item('第二声（阳平）', '由中向高上升；曲线方向通常比绝对音高更关键。'), item('第三声（上声）', '语境中常实现为低声调；完整降升曲线并非每次出现。'), item('第四声（去声）', '从高处快速下降；追踪下降斜率和终点。'), item('轻声与变调', '轻声通常较短较弱；三声变调等连读变化需要音节和文本对齐。')]
    : [item('Tone 1 · high level', 'Track whether within-syllable F0 remains high and comparatively level.'), item('Tone 2 · rising', 'Track a mid-to-high rise; contour direction is generally more informative than absolute height.'), item('Tone 3 · low/dipping', 'Often realized as a low tone in context; the full fall-rise shape is not required on every token.'), item('Tone 4 · falling', 'Track a rapid high-to-low fall, including slope and endpoint.'), item('Neutral tone + sandhi', 'Neutral tone is typically shorter and weaker; Tone-3 sandhi and connected-speech changes need syllable/text alignment.')];
  if (language === 1) return ja
    ? [item('モーラ間F0輪郭', '各モーラの相対的な高低を追跡。絶対Hzではなく輪郭を比較。'), item('アクセント下降', '高から低へ落ちる位置を語・アクセント句単位で検出。'), item('初頭上昇と圧縮', '句頭の上昇とアクセント後のF0圧縮を測定。'), item('モーラ長', 'モーラの均一性、長母音、促音の持続時間を比較。'), item('句境界リセット', 'アクセント句やイントネーション句の開始時のF0リセットを測定。')]
    : [item('Mora-to-mora F0', 'Track relative high/low movement across morae rather than absolute Hz.'), item('Accent-drop location', 'Detect where pitch falls within a word or accentual phrase.'), item('Initial rise and compression', 'Measure phrase-initial rise and post-accent F0 compression.'), item('Mora duration', 'Compare mora regularity, long vowels, and geminate closure duration.'), item('Phrase-boundary reset', 'Measure F0 reset at accentual and intonational phrase boundaries.')];
  return ja
    ? [item('強勢コントラスト', '強勢音節と非強勢音節のピッチ・長さ・音量差を測定。'), item('内容語の卓立度', '焦点となる内容語が周辺語から十分に際立つかを分析。'), item('機能語の弱化', '機能語の短縮、低強度化、母音弱化を追跡。'), item('核アクセント', '句内で最も重要なピッチアクセントの位置を特定。'), item('句末輪郭', '平叙文、疑問文、継続を示す句末F0移動を測定。')]
    : [item('Stress contrast', 'Measure pitch, duration, and level differences between stressed and unstressed syllables.'), item('Content-word prominence', 'Analyze whether focused content words stand out from surrounding speech.'), item('Function-word reduction', 'Track shortening, reduced level, and vowel reduction in function words.'), item('Nuclear accent', 'Locate the most prominent pitch accent within an intonational phrase.'), item('Phrase-final contour', 'Measure final F0 movement associated with statements, questions, and continuation.')];
}

/** Gender-associated sociophonetic notes for a speech language. */
export function genderContent(language) {
  const ja = isJapanese(), zh = isChinese();
  const item = (tag, title, body) => ({ tag, title, body });
  if (language === 3) return [item('F0', 'Pitch range in Ukrainian', 'Higher mean F0 and expanded phrase-level range can support feminine perception, while lexical stress must remain clear; VTX bands are cross-language guides, not Ukrainian cutoffs.'), item('RES', 'Vowel clarity and resonance', 'Ukrainian generally preserves unstressed-vowel quality more than Russian. A brighter setup should not erase vowel contrasts or palatalization cues.'), item('PRO', 'Stress and melodic movement', 'Preserve free lexical stress while using controlled local rises and phrase-final movement. Do not manufacture English-style reduction around every unstressed syllable.'), item('SOC', 'Region and contact', 'Regional Ukrainian, Ukrainian–Russian contact, age, register, and identity can alter gender-associated styles. No single pattern represents all speakers.')];
  if (language === 4) return [item('F0', 'Pitch range in Russian', 'Mean F0, local range, and phrase-final direction can contribute to gender perception, with broad overlap between speakers.'), item('RES', 'Reduction and source', 'A lighter, brighter source may support feminization, but Russian unstressed-vowel reduction must remain linguistically distinct from a generic brightness score.'), item('PRO', 'Mobile stress and focus', 'Keep mobile lexical stress prominent and allow focus-driven pitch expansion; raising the baseline should not flatten stress contrast or declarative falls.'), item('SOC', 'Register and region', 'Formal versus conversational register, regional background, age, and identity reshape gendered expectations in Russian speech.')];
  if (language === 5) return [item('F0', 'Phrase-level pitch in Korean', 'Gender perception can involve mean F0 and range, but Seoul Korean F0 also carries Accentual Phrase structure and consonant-category information.'), item('RES', 'Source and phonation', 'Lighter source quality and brightness may support feminization, while breathy, tense, and aspirated consonant contrasts must remain intact.'), item('AP', 'Accentual Phrase integrity', 'Range changes should preserve AP-initial high/low patterns, boundary tones, and post-focus compression instead of imposing lexical stress.'), item('SOC', 'Speech level and endings', 'Honorific speech level, sentence endings, age, region, and interactional role strongly interact with gender-associated Korean styles.')];
  if (language === 6) return [item('F0', 'Pitch and Spanish intonation', 'Mean F0 and range contribute to perception, but dialect-specific statement and question contours matter more than one universal target.'), item('RES', 'Resonance and articulation', 'Brighter resonance and lighter source quality may support feminization while maintaining clear five-vowel contrasts and consonant timing.'), item('PRO', 'Stress and nuclear contour', 'Preserve contrastive lexical stress, prenuclear peak alignment, and the dialect-appropriate nuclear/final contour when shifting overall range.'), item('SOC', 'Dialect diversity', 'Caribbean, Mexican, Andean, Rioplatense, Peninsular, and other varieties differ substantially; gender patterns also vary with age, identity, and register.')];
  if (language === 2) return zh
    ? [item('F0', '音高与声调', '平均F0可参与性别感知，但必须保留四声的相对方向和形状；声调类别不能用一个性别音高阈值判断。'), item('RES', '共鸣与声源', '较亮的共鸣、较高的共振峰和较轻的声源可作为女性化训练方向，但本指标是代理值。'), item('TON', '声调完整性', '提高整体音域时，应整体平移声调轮廓，避免压平第二声的上升或第四声的下降。'), item('SOC', '社会与方言差异', '地区、方言、年龄、语体和说话场景会改变性别相关模式；普通话不存在单一男女说话方式。')]
    : [item('F0', 'Pitch and lexical tone', 'Mean F0 can affect gender perception, but the relative direction and shape of the four tones must remain intact; tone identity cannot be judged by one gender threshold.'), item('RES', 'Resonance and source', 'Brighter resonance, higher formants, and a lighter source can support feminization goals, but these microphone measures remain proxies.'), item('TON', 'Tone integrity', 'When raising the overall range, shift tone contours together instead of flattening the Tone-2 rise or Tone-4 fall.'), item('SOC', 'Social and dialect variation', 'Region, dialect, age, register, and speaking context reshape gender-associated patterns; Mandarin has no single female or male speaking style.')];
  if (language === 1) return ja
    ? [item('F0', 'ピッチと分布', '日本語女性話者は英語圏の比較群より高い平均F0を示した研究があり、二峰性の分布も報告されています。ただし固定目標ではありません。'), item('RES', '共鳴と音源', '高めのフォルマント、軽めの音源、明るいスペクトルは女性関連として知覚される場合があります。ピッチだけでは知覚を十分に説明できません。'), item('PRO', '高低アクセント', '語彙的アクセントを保ちながら、女性関連の話し方では場面により高めのレンジや局所的な変化が使われることがあります。過剰な英語式強勢は不自然になり得ます。'), item('SOC', '丁寧さと役割', '日本語ではピッチ、終助詞、語彙、敬語、発話終端がジェンダーや丁寧さと強く相互作用します。世代・地域・職業による差が大きい領域です。')]
    : [item('F0', 'Pitch and distribution', 'Studies have reported higher mean F0 and different—sometimes bimodal—pitch distributions for Japanese women than English-language comparison groups. These are not fixed targets.'), item('RES', 'Resonance and source', 'Higher formants, a lighter source, and brighter spectra may be heard as female-associated. Pitch alone explains only part of listener perception.'), item('PRO', 'Pitch-accent behavior', 'Female-associated styles may use a higher range or more local movement in some contexts while preserving lexical accent. Importing heavy English-style stress can sound unnatural.'), item('SOC', 'Politeness and social role', 'Pitch interacts strongly with sentence endings, vocabulary, honorific style, and politeness. Patterns vary substantially by generation, region, occupation, and situation.')];
  return ja
    ? [item('F0', 'ピッチとイントネーション', '英語で女性関連と知覚される声は、集団平均では高めのF0と広めの変動を示す傾向があります。男性関連では低めのF0と狭めの変動が報告されますが重なりがあります。'), item('RES', '共鳴と音源', '高めのフォルマント、明るい共鳴、軽めのウェイトは女性関連として、低めのフォルマントと重めの音源は男性関連として知覚される傾向があります。'), item('ART', '明瞭度と音量', 'より精密な子音、やや柔らかい音量、変化のあるイントネーションが女性関連として報告される場合があります。話速と強勢の証拠は一貫していません。'), item('SOC', '社会的変異', '方言、民族性、性的指向、年齢、職業、会話相手によりパターンは変化します。英語に単一の女性・男性話法はありません。')]
    : [item('F0', 'Pitch and intonation', 'Female-associated English voices tend toward higher mean F0 and sometimes greater variation at the group level; male-associated voices tend lower and narrower, with substantial overlap.'), item('RES', 'Resonance and source', 'Higher formants, brighter resonance, and lighter vocal weight are often heard as female-associated; lower formants and heavier source quality are often heard as male-associated.'), item('ART', 'Articulation and level', 'More precise consonants, somewhat softer level, and more variable intonation have sometimes been associated with femininity. Evidence for speech rate and stress is inconsistent.'), item('SOC', 'Social variation', 'Dialect, ethnicity, sexuality, age, occupation, audience, and speaking situation all reshape these patterns. English has no single female or male speaking style.')];
}

// ---------------------------------------------------------------------------
// Terminology appendix
// ---------------------------------------------------------------------------
const entry = (term, unit, definition, interpretation) => ({ term, unit, definition, interpretation });

function core() {
  return isJapanese()
    ? [
      entry('F0 / 基本周波数', '単位: Hz', '声帯振動の毎秒の周期数。知覚上のピッチと強く関連します。', '平均、中央値、軌跡は話し方で変化します。ピッチだけでジェンダーは決まりません。'),
      entry('Hz / ヘルツ', '周波数単位', '1 Hzは1秒あたり1周期。VTXは主に音声F0をHzで表示します。', 'Hz差は知覚上等間隔ではないため、範囲比較には半音も使用します。'),
      entry('ピッチ幅', '単位: st / 半音', '30秒窓内の高低差。VTXでは検出された最高・最低の半音差です。', '外れ値の影響を受けます。広いほど良いという意味ではありません。'),
      entry('ピッチ安定度', '単位: cents', '30秒間のピッチの標準偏差。100 centsは1半音です。', '値が小さいほど一定。会話では意図的なイントネーションも変動として含まれます。'),
      entry('ピッチ信頼度', '単位: %', '自己相関による周期性の強さ。VTXがF0候補をどれだけ明確に検出したかを示します。', '発音の良し悪しではありません。雑音、息漏れ、フライで低下することがあります。'),
      entry('相対音量', '単位: dBFS', 'デジタル最大値に対する信号レベル。0 dBFSが上限です。', '校正済みSPLではありません。マイク距離や入力ゲインで変化します。'),
    ]
    : [
      entry('F0 / fundamental frequency', 'UNIT: Hz', 'The rate of vocal-fold vibration in cycles per second; strongly related to perceived pitch.', 'Mean, median, and contour vary with task. Pitch alone does not determine perceived gender.'),
      entry('Hz / hertz', 'FREQUENCY UNIT', 'One cycle per second. VTX primarily displays detected voice F0 in hertz.', 'Equal Hz differences are not perceptually equal, so VTX also uses semitones for spans.'),
      entry('Pitch span', 'UNIT: st / semitones', 'Difference between the detected high and low pitches in the rolling 30-second window.', 'Sensitive to outliers. A wider span is not inherently better.'),
      entry('Pitch stability', 'UNIT: cents', 'Standard deviation of pitch across 30 seconds. One semitone equals 100 cents.', 'Lower means steadier; intentional conversational intonation also increases this value.'),
      entry('Pitch confidence', 'UNIT: %', 'Autocorrelation periodicity showing how clearly VTX detected an F0 candidate.', 'Not a quality grade. Noise, breathiness, and fry may reduce it.'),
      entry('Relative level', 'UNIT: dBFS', 'Signal level relative to the digital maximum, where 0 dBFS is the ceiling.', 'Not calibrated sound-pressure level; microphone distance and gain change it.'),
    ];
}

function quality() {
  return isJapanese()
    ? [
      entry('スペクトル輝度', '単位: 相対 %', '高周波エネルギーの重心から求める、マイク依存の明るさ指標。', '共鳴そのものやフォルマント測定ではありません。母音とマイクで変化します。'),
      entry('ボーカルウェイト', '単位: 相対 %', 'H1–H2に基づく軽い/重い音源品質の代理指標。', '解剖学的な声帯重量ではありません。ピッチ、母音、音量に影響されます。'),
      entry('H1–H2', '単位: dB差', '基本周波数成分と第2倍音の振幅差。スペクトル傾斜と声門閉鎖の代理。', 'VTXではフォルマント補正なしのため個人内比較に適します。'),
      entry('ボーカルフライ', '単位: 活動 %', '低F0、周期不規則性、音源の締まりを組み合わせた複合指標。', '確定的なフライ検出ではありません。低い通常音声でも上昇する場合があります。'),
      entry('鼻腔共鳴プロキシ', '単位: 相対 %', '低周波の鼻腔ピーク候補と第一フォルマント帯の減衰から求める単一マイク推定値。', 'ナゾメータのnasalanceではありません。母音、鼻音、マイク、距離に影響されるため個人内比較用です。'),
      entry('共鳴', '説明用語', '声道が特定の周波数を強める働き。声のサイズ感や音色に関係します。', 'VTXの輝度は共鳴の簡易代理であり、完全な共鳴分析ではありません。'),
      entry('フォルマント', '単位: Hz', '声道の共鳴ピーク。一般にF1、F2、F3などと表記します。', '正確な追跡には制御母音とより高度なLPC解析が必要です。'),
    ]
    : [
      entry('Spectral brightness', 'UNIT: RELATIVE %', 'Microphone-relative brightness derived from the center of high-frequency spectral energy.', 'Not a direct resonance or formant measurement; changes with vowels and microphones.'),
      entry('Vocal weight', 'UNIT: RELATIVE %', 'A lighter-to-heavier source-quality proxy derived primarily from H1–H2.', 'Not anatomical vocal-fold weight; affected by pitch, vowel, and level.'),
      entry('H1–H2', 'UNIT: dB DIFFERENCE', 'Amplitude difference between the fundamental and second harmonic; a proxy for spectral tilt and glottal closure.', 'VTX does not formant-correct it, so within-speaker comparison is most appropriate.'),
      entry('Vocal fry activity', 'UNIT: %', 'Composite of low F0, periodic irregularity, and firm source quality.', 'Probabilistic, not definitive; ordinary low speech may sometimes raise it.'),
      entry('Nasal resonance proxy', 'UNIT: RELATIVE %', 'Single-microphone estimate from candidate low-frequency nasal-pole energy relative to the first-formant region.', 'Not clinical nasalance. Vowels, nasal consonants, microphone response, and distance affect it; use within-speaker comparisons.'),
      entry('Resonance', 'DESCRIPTIVE TERM', 'Selective amplification by the vocal tract, contributing to perceived size and timbre.', 'VTX brightness is a simplified proxy, not a complete resonance analysis.'),
      entry('Formants', 'UNIT: Hz', 'Vocal-tract resonance peaks conventionally labeled F1, F2, F3, and so forth.', 'VTX shows microphone-relative spectral peak estimates. Use sustained controlled vowels; these are not laboratory LPC tracks.'),
      entry('Formant confidence', 'UNIT: %', 'Peak prominence combined with pitch periodicity for the displayed F1–F3 estimates.', 'Low confidence means the value should be ignored. Vowel identity, pitch, noise, and microphone response can move estimates.'),
    ];
}

function languageTerms() {
  return isJapanese()
    ? [
      entry('イントネーション', '韻律', '句や文全体にわたるピッチ変化。焦点、態度、文型などを伝えます。', '英語と日本語では機能と典型的な形が異なります。'),
      entry('強勢', '主に英語', '音節や語をピッチ、長さ、音量などの組み合わせで目立たせる仕組み。', '日本語のピッチアクセントと同一ではありません。'),
      entry('卓立度', '複合指標', '周辺の発話より知覚的に目立つ度合い。', 'VTXではF0移動、音量変動、ピッチ幅から代理計算します。'),
      entry('ピッチアクセント', '主に日本語', '語またはアクセント句内の相対的な高低パターン。', '方言で異なります。正確な採点にはモーラと語の整列が必要です。'),
      entry('モーラ', '日本語のタイミング単位', 'かな1拍に近い時間単位。長母音、撥音、促音も1モーラを構成します。', '音節と必ずしも一致しません。'),
      entry('アクセント下降', '日本語F0イベント', 'アクセント核に関連する高から低へのピッチ下降。', '位置の自動判定には文字起こしとモーラ境界が必要です。'),
      entry('句境界リセット', 'F0イベント', '新しい句の開始でピッチが基準位置へ戻る動き。', '言語、話者、文脈で大きく変化します。'),
      entry('語彙声調', '中国語', '音節内のF0輪郭が語の意味を区別する体系。', '普通話には4声と軽声があり、正確な採点には音節整列が必要です。'),
      entry('自由・移動強勢', 'ウクライナ語・ロシア語', '強勢位置が語ごと、または語形によって変わり得る仕組み。', 'F0、長さ、音量の複合で追跡します。'),
      entry('アクセント句（AP）', '韓国語', '独自の高低パターンと境界を持つ韻律単位。', '語強勢とは異なり、句頭子音が初期F0に影響します。'),
      entry('語彙強勢', 'スペイン語', '強勢位置が語形や意味を区別する音節卓立。', 'F0、長さ、強度が関与し、方言差があります。'),
      entry('核アクセント', '句レベル', 'イントネーション句内で最後または最重要の卓立イベント。', 'スペイン語などの文型輪郭の比較に重要です。'),
    ]
    : [
      entry('Intonation', 'PROSODY', 'Pitch movement across phrases and sentences, communicating focus, attitude, and sentence type.', 'Its functions and typical shapes differ between English and Japanese.'),
      entry('Stress', 'PRIMARILY ENGLISH', 'Prominence created through combinations of pitch, duration, level, and other cues.', 'Not equivalent to Japanese pitch accent.'),
      entry('Prominence', 'COMPOSITE CONCEPT', 'How strongly a syllable or word stands out perceptually from surrounding speech.', 'VTX approximates it from F0 movement, level variation, and pitch span.'),
      entry('Pitch accent', 'PRIMARILY JAPANESE', 'Relative high/low pattern within a word or accentual phrase.', 'Varies by dialect; exact scoring requires aligned words and morae.'),
      entry('Mora', 'JAPANESE TIMING UNIT', 'A timing unit roughly corresponding to a kana beat; long vowels, moraic /n/, and geminates add morae.', 'A mora is not always the same as a syllable.'),
      entry('Accent drop', 'JAPANESE F0 EVENT', 'High-to-low pitch fall associated with an accent nucleus.', 'Automatic location requires a transcript and mora boundaries.'),
      entry('Phrase-boundary reset', 'F0 EVENT', 'Return or jump toward a new pitch baseline at the start of a phrase.', 'Varies considerably with language, speaker, and context.'),
      entry('Lexical tone', 'MANDARIN', 'A syllable-level F0 contour that distinguishes word meaning.', 'Mandarin has four citation tones plus neutral tone; exact scoring requires syllable alignment.'),
      entry('Tone sandhi', 'MANDARIN', "Context-conditioned change to a tone's realization, such as third-tone sandhi.", 'Citation-tone templates should not be forced onto every connected-speech token.'),
      entry('Free/mobile stress', 'UKRAINIAN + RUSSIAN', 'Lexical stress that can occur on different syllables and may shift across word forms.', 'Track combined F0, duration, and level rather than pitch alone.'),
      entry('Accentual Phrase (AP)', 'KOREAN', 'A prosodic unit carrying patterned high/low targets and phrase-edge cues.', 'Not equivalent to lexical stress; the initial consonant can affect initial F0.'),
      entry('Lexical stress', 'SPANISH', 'Contrastive syllable prominence involving F0, duration, and intensity.', 'Stress position and cue weighting vary; exact scoring requires syllable alignment.'),
      entry('Nuclear accent', 'PHRASE LEVEL', 'The final or most important prominence event in an intonational phrase.', 'Important for comparing Spanish and Slavic statement, question, and focus contours.'),
    ];
}

function graphTerms() {
  return isJapanese()
    ? [
      entry('ライブピッチ軌跡', '30秒窓', '検出されたF0を時間に沿って描いたスクロールグラフ。', '無声音や信頼度不足は線の切れ目になります。'),
      entry('女性関連帯', 'VTX: 170 Hz以上', '研究上女性関連と知覚されやすいF0領域を示す背景帯。', '女性の定義でも合格基準でもありません。言語・個人差があります。'),
      entry('重複帯', 'VTX: 130–170 Hz', '異なるジェンダー知覚が重なりやすい参照領域。', '声全体の知覚は共鳴、音源品質、話し方にも依存します。'),
      entry('男性関連帯', 'VTX: 130 Hz未満', '研究上男性関連と知覚されやすいF0領域を示す背景帯。', '男性の定義でも合格基準でもありません。'),
      entry('リファレンス', '独立解析', '許可されたYouTube区間から抽出した比較用メトリクスと輪郭。', 'ライブデータとは混合されず、一時音声は解析後削除されます。'),
      entry('統合言語指標', '単位: proxy %', '既存メトリクスを英語または日本語の韻律に関連付けた複合値。', '文字起こしなしの代理指標で、発音正確度の点数ではありません。'),
    ]
    : [
      entry('Live pitch contour', '30-SECOND WINDOW', 'Scrolling plot of detected F0 over time.', 'Unvoiced or low-confidence frames appear as gaps.'),
      entry('Female-associated band', 'VTX: 170 Hz AND ABOVE', 'Background reference region more often associated with female perception in cited literature.', 'Not a definition of women or a passing threshold; varies by language and person.'),
      entry('Overlap band', 'VTX: 130–170 Hz', 'Reference region where gender perceptions commonly overlap.', 'Whole-voice perception also depends on resonance, source quality, and speech behavior.'),
      entry('Male-associated band', 'VTX: BELOW 130 Hz', 'Background reference region more often associated with male perception.', 'Not a definition of men or a passing threshold.'),
      entry('Reference', 'SEPARATE ANALYSIS', 'Metrics and contour extracted from a permitted YouTube segment for comparison.', 'Never merged with live data; temporary audio is deleted after analysis.'),
      entry('Integrated language indicator', 'UNIT: PROXY %', 'Composite connecting existing measurements to English- or Japanese-relevant prosody.', 'Transcript-free proxy, not a pronunciation-accuracy score.'),
    ];
}

function limits() {
  return isJapanese()
    ? [
      entry('代理指標 / proxy', '解釈ラベル', '直接測定できない概念を、関連する音響特徴から近似した値。', 'ウェイト、フライ、言語指標には必ずproxyとしての限界があります。'),
      entry('個人内比較', '推奨用途', '同じ話者、マイク、距離、環境でセッション間の変化を比較する方法。', '異なる人や機材の絶対値比較より信頼できます。'),
      entry('マイク感度', 'ユーザー設定', 'ライブ検出の音量ゲートと周期性条件を調整します。', '音声を電気的に増幅するボリュームではありません。'),
      entry('ジェンダー関連', '社会音声学', '集団研究で特定のジェンダー知覚と関連した傾向。', '個人の性別、正しさ、自然さを判定するものではありません。'),
      entry('文字起こし整列', '未実装の高度解析', '認識した語を音声中の時刻、音節、モーラに対応させる処理。', '正確な強勢、アクセント下降、モーラ長の採点に必要です。'),
    ]
    : [
      entry('Proxy', 'INTERPRETATION LABEL', 'Approximation of a concept that cannot be measured directly, using related acoustic features.', 'Weight, fry, and language indicators all carry proxy limitations.'),
      entry('Within-speaker comparison', 'RECOMMENDED USE', 'Compare changes for the same person with similar microphone, distance, and environment.', 'More dependable than comparing absolute values across people or equipment.'),
      entry('Microphone sensitivity', 'USER CONTROL', 'Adjusts the live level gate and periodicity requirement.', 'Not an electrical recording-volume or amplification control.'),
      entry('Gender-associated', 'SOCIOPHONETIC TERM', 'Group-level tendency associated with a gender perception in research.', 'Does not determine anyone’s identity, correctness, or naturalness.'),
      entry('Transcript alignment', 'FUTURE ADVANCED ANALYSIS', 'Mapping recognized words to exact audio times, syllables, and morae.', 'Required for exact stress, accent-drop, and mora-duration scoring.'),
    ];
}

/** Terminology appendix sections for the current UI language. */
export function terminologySections() {
  return [
    { title: L('CORE ACOUSTIC METRICS', 'コア音響メトリクス', '核心声学指标', 'ОСНОВНІ АКУСТИЧНІ МЕТРИКИ', 'ОСНОВНЫЕ АКУСТИЧЕСКИЕ МЕТРИКИ', '핵심 음향 지표', 'MÉTRICAS ACÚSTICAS PRINCIPALES'), items: core() },
    { title: L('VOICE-QUALITY METRICS', '音声品質メトリクス', '音质指标', 'МЕТРИКИ ЯКОСТІ ГОЛОСУ', 'МЕТРИКИ КАЧЕСТВА ГОЛОСА', '음질 지표', 'MÉTRICAS DE CALIDAD VOCAL'), items: quality() },
    { title: L('LANGUAGE + PROSODY TERMS', '言語・韻律用語', '语言与韵律术语', 'МОВА ТА ПРОСОДІЯ', 'ЯЗЫК И ПРОСОДИЯ', '언어 및 운율 용어', 'TÉRMINOS DE LENGUA Y PROSODIA'), items: languageTerms() },
    { title: L('GRAPH + REFERENCE TERMS', 'グラフ・リファレンス用語', '图表与参考术语', 'ГРАФІК І ЗРАЗОК', 'ГРАФИК И ЭТАЛОН', '그래프 및 참조 용어', 'TÉRMINOS DE GRÁFICA Y REFERENCIA'), items: graphTerms() },
    { title: L('INTERPRETATION + LIMITS', '解釈と制限', '解释与限制', 'ТЛУМАЧЕННЯ ТА ОБМЕЖЕННЯ', 'ИНТЕРПРЕТАЦИЯ И ОГРАНИЧЕНИЯ', '해석 및 제한', 'INTERPRETACIÓN Y LÍMITES'), items: limits() },
  ];
}

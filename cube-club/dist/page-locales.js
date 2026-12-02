import { getLocale, t } from './i18n.js';

const copy = {
  '.': ['。', '。'],
  '3D cube set to your sticker colors. Drag or use arrow keys to rotate the view.': ['按你录入的贴纸颜色显示的 3D 魔方。拖动或使用方向键旋转视角。', '入力した色を反映した 3D キューブ。ドラッグまたは矢印キーで視点を回転できます。'],
  '3D cube showing the lesson goal. Drag or use arrow keys to rotate the view.': ['显示课程目标的 3D 魔方。拖动或使用方向键旋转视角。', 'レッスンの完成形を示す 3D キューブ。ドラッグまたは矢印キーで視点を回転できます。'],
  '3D demonstration cube. Drag or use arrow keys to rotate the view.': ['3D 演示魔方。拖动或使用方向键旋转视角。', 'デモ用 3D キューブ。ドラッグまたは矢印キーで視点を回転できます。'],
  '3D practice cube. Drag or use arrow keys to rotate the view.': ['3D 练习魔方。拖动或使用方向键旋转视角。', '練習用 3D キューブ。ドラッグまたは矢印キーで視点を回転できます。'],
  Advanced: ['进阶', '上級'],
  'Advanced methods': ['进阶解法', '上級解法'],
  'Advanced CFOP': ['进阶 CFOP', '上級 CFOP'],
  'Algorithm library': ['公式库', '手順集'],
  Algorithms: ['公式库', '手順集'],
  Back: ['后', '奥'],
  Beginner: ['入门', '入門'],
  'Beginner method': ['入门解法', '入門解法'],
  'Build a white cross, then check that each edge lines up with the center on its side.': ['拼出白色十字，再确认各棱块的侧面颜色与同侧中心块对齐。', '白い十字を作り、各エッジの側面の色が同じ面のセンターと揃っているか確認します。'],
  'CFOP LAST LAYER': ['CFOP 末层', 'CFOP 最終層'],
  'CUBE VERIFIED': ['魔方状态已验证', 'キューブの状態を確認済み'],
  'Cancel exact search': ['取消精确搜索', '厳密探索を中止'],
  Cases: ['公式', '手順'],
  'Clockwise is as seen looking straight at the face you’re turning. Dragging changes your view while the face letters stay fixed.': ['顺时针以正对要转动的面为准。拖动只改变视角，各面的字母仍然固定。', '時計回りは、回す面を正面から見たときの向きです。ドラッグで視点を変えても、各面の記号は変わりません。'],
  'Close move notation': ['关闭转动记号', '回転記号の説明を閉じる'],
  'Cross, F2L, OLL, PLL': ['十字、F2L、OLL、PLL', 'クロス、F2L、OLL、PLL'],
  'Cube Club home': ['Cube Club 首页', 'Cube Club ホーム'],
  'Cube Club | Learn to solve a Rubik’s Cube': ['Cube Club | 学习还原三阶魔方', 'Cube Club | ルービックキューブの解き方'],
  'Cube tip': ['魔方技巧', 'キューブのコツ'],
  'Cube view': ['魔方视图', 'キューブ表示'],
  'CubeSkills beginner method': ['CubeSkills 入门解法', 'CubeSkills の入門解法'],
  'CubeSkills F2L cases': ['CubeSkills F2L 情形', 'CubeSkills の F2L パターン'],
  'CubeSkills four-look last layer': ['CubeSkills 四步末层解法', 'CubeSkills の 4 ルック最終層'],
  'Full OLL and PLL reference': ['OLL 与 PLL 参考资料', 'OLL・PLL の参考資料'],
  DEMONSTRATION: ['演示', 'デモ'],
  Demo: ['演示', 'デモ'],
  Down: ['下', '下'],
  'Drag to rotate': ['拖动旋转视角', 'ドラッグで視点を回転'],
  'Each letter represents a face of the cube. Read a sequence from left to right. Keep the same grip unless a lesson asks you to reorient the cube.': ['每个字母代表魔方的一个面。公式从左到右读。除非课程要求转动整个魔方，否则保持握法不变。', '各文字はキューブの面を表します。手順は左から右に読みます。キューブ全体の向きを変える指示があるとき以外は、同じ持ち方を保ちます。'],
  'Enable JavaScript to use the interactive lessons and practice cube.': ['请启用 JavaScript，以使用互动课程和练习魔方。', '対話型レッスンと練習用キューブを使うには、JavaScript を有効にしてください。'],
  Example: ['示例', '例'],
  'FREE PRACTICE': ['自由练习', 'フリー練習'],
  'Find your pattern, match the grip shown, and play the formula one move at a time.': ['找到与你的魔方相同的图案，按图调整握法，再逐步播放公式。', '同じパターンを探し、図と同じ向きに持って、手順を一手ずつ再生します。'],
  Front: ['前', '手前'],
  'Further reading': ['延伸阅读', '参考資料'],
  Goal: ['目标', '完成形'],
  'God’s Number is 20': ['魔方的上帝之数是 20', '神の数は 20'],
  'Interactive cube': ['互动魔方', '操作できるキューブ'],
  'Judge clockwise while looking straight at the face you’re turning.': ['判断顺时针时，正对你要转动的面。', '時計回りの向きは、回す面を正面から見て判断します。'],
  'Keep searching for proof': ['继续搜索以证明最短', '最短性の証明まで探索を続ける'],
  'Kociemba’s two-phase method': ['Kociemba 两阶段算法', 'Kociemba の二段階法'],
  'Korf’s optimal search': ['Korf 的最优搜索', 'Korf の最適探索'],
  Language: ['语言', '言語'],
  'Layer by layer': ['层先法', '層ごとに揃える'],
  Learn: ['课程', '学ぶ'],
  'Learn beginner and CFOP methods, explore shortest solutions, and scan your own 3×3 Rubik’s Cube for an interactive tutorial.': ['学习三阶魔方入门解法与 CFOP，探索最短解，或扫描自己的魔方生成互动教程。', '3×3 キューブの入門解法と CFOP、最短解を学び、手持ちのキューブをスキャンして対話型ガイドを作れます。'],
  'Learning track': ['学习路线', '学習コース'],
  Left: ['左', '左'],
  'Lesson 1 of 7': ['第 1 课，共 7 课', 'レッスン 1 / 7'],
  Lessons: ['课程列表', 'レッスン一覧'],
  'Lessons completed': ['已完成的课程', '完了したレッスン'],
  'Main navigation': ['主导航', 'メインナビゲーション'],
  'Make the white cross': ['拼出白色十字', '白いクロスを作る'],
  'Mark complete': ['标记完成', '完了にする'],
  'Mark complete & continue': ['完成并继续', '完了して次へ'],
  'Move guide': ['操作导引', '手順ガイド'],
  'Move notation': ['转动记号', '回転記号'],
  'Move sequence': ['转动序列', '回転手順'],
  'Next move': ['下一步', '次の一手'],
  'Open move notation': ['查看转动记号', '回転記号を見る'],
  'Open the full OLL library': ['查看完整 OLL 公式库', 'OLL 手順集を開く'],
  'Play moves': ['播放步骤', '手順を再生'],
  'Play this stage': ['播放本阶段', 'この段階を再生'],
  'Playback speed': ['播放速度', '再生速度'],
  Practice: ['练习', '練習'],
  'Practice cube': ['练习魔方', '練習用キューブ'],
  'Previous lesson': ['上一课', '前のレッスン'],
  'Previous move': ['上一步', '前の一手'],
  'Prove the fewest turns': ['验证最少步数', '最小手数を証明'],
  'QUICK REFERENCE': ['速查', 'クイックリファレンス'],
  'Reset cube': ['重置魔方', 'キューブをリセット'],
  'Reset demonstration': ['重置演示', 'デモをリセット'],
  'Reset viewing angle': ['重置视角', '視点をリセット'],
  'Restart tutorial': ['重新开始导引', 'ガイドを最初から'],
  'Review stickers': ['检查贴纸', 'ステッカーを確認'],
  Right: ['右', '右'],
  'Rotate the whole cube in the direction of R, U, or F, respectively. Read the remaining moves from the new grip.': ['分别沿 R、U、F 的方向转动整个魔方，换好握法后再读剩余步骤。', 'キューブ全体をそれぞれ R、U、F と同じ向きに回します。以降は持ち替えた向きから手順を読みます。'],
  'Rubik’s official solve guide': ['Rubik’s 官方还原指南', 'Rubik’s 公式の解き方ガイド'],
  'SCAN & SOLVE': ['扫描与求解', 'スキャンして解く'],
  SOLVED: ['已还原', '完成'],
  'STARTING STATE': ['起始状态', '開始状態'],
  'STEP 1 OF 7': ['第 1 步，共 7 步', 'ステップ 1 / 7'],
  Scan: ['扫描', 'スキャン'],
  'Scan & solve': ['扫描与求解', 'スキャンして解く'],
  'Scan all six faces or enter their colors by hand. Then follow a tutorial built from your cube’s current state.': ['扫描六个面或手动录入颜色，再跟着为当前局面生成的教程还原。', '6 面すべてをスキャンするか、色を手入力します。その状態に合わせて作成された手順で揃えましょう。'],
  Scramble: ['打乱', 'スクランブル'],
  'Scramble the cube or start solved. Use the move buttons to turn any face.': ['可以先打乱，也可以从还原状态开始。用转动按钮操作任意一个面。', 'スクランブルするか、完成状態から始めます。各面は対応するボタンで回せます。'],
  'Scramble used': ['打乱公式', '使用したスクランブル'],
  'Shortest search': ['最短解搜索', '最短解の探索'],
  'Shortest-path lab': ['最短路径实验', '最短経路の実験'],
  'Solution method': ['还原方法', '解法'],
  'Solve your cube': ['还原你的魔方', '自分のキューブを解く'],
  'Start with yellow up and green facing you. Choose a method, then follow the turns on your cube.': ['从黄色朝上、绿色朝前开始。选择一种解法，再在实物魔方上跟做。', '黄色を上、緑を手前に持ちます。解法を選び、実物のキューブを手順に沿って回します。'],
  'THE 3×3 GUIDE': ['三阶魔方指南', '3×3 キューブガイド'],
  'The 2 means a 180° turn in either direction.': ['数字 2 表示转动 180°，两个方向都可以。', '2 は 180° 回転です。どちら向きに回しても同じ結果になります。'],
  'The prime mark means 90° counterclockwise.': ['撇号表示逆时针转动 90°。', 'プライム記号は反時計回りに 90° 回すことを表します。'],
  'Try it yourself': ['动手练习', '自分で回してみる'],
  'Turn a face': ['转动魔方面', '面を回す'],
  'Turn the middle slice in the same direction as L, D, or F, respectively.': ['分别沿 L、D、F 的方向转动对应的中层。', 'それぞれ L、D、F と同じ向きに、対応する中間層を回します。'],
  'Turn the named outer face and the layer next to it together. For example, r is the right two layers. Rw means the same as r.': ['同时转动字母所指的外层及相邻的一层。例如 r 表示转动右侧两层，Rw 与 r 相同。', '記号が示す外層と隣の層を同時に回します。たとえば r は右側の 2 層です。Rw も r と同じです。'],
  'Turn the right face 90° clockwise.': ['将右面顺时针转动 90°。', '右面を時計回りに 90° 回します。'],
  'Tutorial stages': ['教程阶段', 'ガイドの段階'],
  Undo: ['撤销', '元に戻す'],
  Up: ['上', '上'],
  'Verify the shortest solution': ['验证最短解', '最短解を検証'],
  'What to check': ['完成检查', '確認ポイント'],
  'What to do': ['操作步骤', '進め方'],
  'Wide turns, slices, and regrips': ['宽层、中层和整转', 'ワイド回転・中間層・持ち替え'],
  'Your 3D cube': ['你的 3D 魔方', '自分の 3D キューブ'],
  'Your progress': ['学习进度', '学習の進捗'],
  'Your solution': ['你的还原步骤', 'あなたの解法'],
};

export function ui(english) {
  return Object.hasOwn(copy, english) ? t(english, ...copy[english]) : english;
}

export function localizePage(document) {
  document.documentElement.lang = getLocale();
  if (getLocale() === 'en') return;
  document.title = ui(document.title);
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = ui(description.content);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script, style, svg')) continue;
    const english = node.data.trim();
    if (english && Object.hasOwn(copy, english)) node.data = node.data.replace(english, () => ui(english));
  }
  for (const node of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
    for (const attribute of ['aria-label', 'title', 'placeholder']) {
      if (node.hasAttribute(attribute)) node.setAttribute(attribute, ui(node.getAttribute(attribute)));
    }
  }
}

# One StepS コーポレートサイト

One StepS のコーポレートサイトと LP です。Astro 7 のサーバー実行で動き (自前サーバーは `@astrojs/node`、Vercel は `@astrojs/vercel` を自動で切り替え)、管理画面 (`/kanri`) からお知らせ・資料・出展情報を編集できます。
デモギャラリー (`/demos`) では、各デモの画面を写したガイドツアー (画面の写し + 吹き出し + 「次へ」) を見られます。

## 自分の PC で動かす

Node.js 22.23.4 以上が必要です。

```sh
npm ci                     # package-lock.json どおりの版で入れる
cp .env.example .env       # ADMIN_PASSWORD に管理画面のパスワード (10 文字以上) を入れる
npm run dev                # http://localhost:4321
```

- `ADMIN_PASSWORD` が空でもサイトは動きます。管理画面にログインできないだけです。
- お知らせ・資料・アップロード画像は `data/` に保存されます (git 管理外)。最初は空なので、お知らせなどは管理画面から足して確かめてください。
- お問い合わせを送ると、管理画面の「お問い合わせ」に残ります。あわせて `ryota.tayama@onesteps.net` と `shiita.ishigaki@onesteps.net` にメールで届きます (お問い合わせ・資料ダウンロード・開発のご相談すべて)。送るには `.env` に `RESEND_API_KEY` が必要で、Resend で `onesteps.net` のドメイン認証を済ませておきます。宛先は `CONTACT_TO_EMAIL` で変えられます。
- URL の末尾に `/` を付けると 404 になります (`trailingSlash: 'never'`)。`/demos` のように開いてください。

本番と同じ形で確かめるときは、`npm run build` → `node dist/server/entry.mjs` (または `npm run preview`) で起動します。

## Vercel に公開する

公開先は `https://onesteps.co.jp` です。`astro.config.mjs` は、Vercel でビルドされるとき (`VERCEL` が設定されているとき) だけ Vercel 用アダプターに切り替わります。

Vercel の関数はファイルを保存しても残らないため、管理画面のデータ (お知らせ・資料・実績・お問い合わせ・アップロード画像) は **Vercel Blob (非公開)** に保存します。`BLOB_READ_WRITE_TOKEN` があると自動で切り替わり、なければ従来どおり `data/` に保存します (`src/lib/cms/storage.ts`)。

1. Vercel でこのリポジトリを Import する (Framework は Astro、そのままで可)。
2. Storage → **Blob** を作成する。**Access は Private** にし、リージョンは日本 (Tokyo) を選び、このプロジェクトに接続する (`BLOB_READ_WRITE_TOKEN` が自動で入る)。
3. Settings → Environment Variables に次を入れる。

   | 名前 | 内容 |
   | --- | --- |
   | `ADMIN_PASSWORD` | 管理画面の初期パスワード (10 文字以上) |
   | `ADMIN_SESSION_SECRET` | ログインの署名用の長いランダム文字列 (`openssl rand -hex 32`) |
   | `RESEND_API_KEY` | お問い合わせメールの送信用 |
   | `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL` | 任意。宛先・差出人を変えるとき |

4. Settings → Functions の Function Region を日本 (Tokyo `hnd1`) にする。
5. いまの `data/` の内容を Blob へ移す (任意)。Vercel の Storage → Blob → `.env.local` タブの `BLOB_READ_WRITE_TOKEN` を使う。

   ```sh
   BLOB_READ_WRITE_TOKEN=... npm run data:migrate -- --dry-run   # 送る内容の確認だけ
   BLOB_READ_WRITE_TOKEN=... npm run data:migrate                # 実行 (本番にすでにあるものは上書きしない)
   ```

   パスワード (`auth.json`)・署名の鍵・お問い合わせ履歴は移しません (お問い合わせ履歴は `--with-inquiries` で移せます)。

仕組みの注意:

- 画像・資料は `/uploads/...` で配信します。非公開の Blob から関数が読み出して返し、CDN に長く保存させます。
- Vercel の関数は 1 回のリクエストが 4.5MB までです。大きなファイルはブラウザから Blob へ直接送り、サーバーで中身を確かめて取り込みます (管理画面が自動で切り替えます)。
- 複数のサーバーが同時に動くため、保存は「読んだ時点の版」を添えて行い、他で先に更新されていたら読み直してやり直します。
- お問い合わせの連続送信を防ぐ回数制限と、ログインの試行制限は、サーバーごとの記憶です (Vercel では複数のサーバーに分かれるため、厳密な上限にはなりません)。

## 動作確認のポイント

| ページ | 確かめること |
| --- | --- |
| `/` | トップページ。「Demo」の節に全デモのカード。ヘッダーの「デモ」とフッターの「デモギャラリー」から `/demos` へ行ける |
| `/ai-for-manufacturing` | 製造業LP。SOLUTION の 01 (図面AI)・02 (工程管理AI) の「デモ画面を見る」がツアーへ、画像はデモの画面。04 (オーダーメイド開発) の画像はチャットボットのデモの画面で、「関連するデモ」からツアーへ。03 の画像はまだ「準備中」 |
| `/demos` | デモギャラリー。業種タグ (建設・設備 / 製造業) で絞り込める。ヘッダーのメニュー「デモ」から行ける |
| `/demos/drawing-layout-estimate` | 図面からの割付と概算見積り (題材: 床暖房、9 ステップ) |
| `/demos/elevation-layout-quantity` | 展開図からの割付と数量 (題材: 大判タイル、10 ステップ) |
| `/demos/procurement-agent` | 調達エージェント (10 ステップ) |
| `/demos/answer-and-improve` | 資料をもとに答え、運用しながら賢くなるチャットボット (題材: 家電の製品サポート、11 ステップ) |
| `/contact` | お問い合わせ。ツアーの最後の「相談する」から来ると、お問い合わせの内容が選ばれた状態になる |
| `/kanri` | 管理画面 (`ADMIN_PASSWORD` でログイン) |

ツアーのページで確かめること:
- 最初の画面に「こんな困りごとはありませんか」が出る (形式 v2 のツアー)。「体験をはじめる」で始まる
- 枠が脈打つステップは、枠を押すと進む (吹き出しに「枠の中を押すと進みます」)。「次へ」/「＜」、キーボードの ← → でも動く
- AI を動かすステップで押すと、「AI が…しています」の演出のあとに結果の画面が出る。つなぎの動画があるステップでは、動画が流れてから次の画面になる (「飛ばす」「次へ」で飛ばせる)
- 吹き出しとハイライトの位置が、画面の写しの指す場所に合っている
- スマートフォンの幅では、吹き出しが画像の下に出る。押せる場所は 44px 四方より小さくならない
- 動きを減らす設定 (prefers-reduced-motion) では、枠が脈打たず、演出は短く、動画は流さない
- JavaScript を切ると、困りごと・全ステップ・変わったこと・ほかの業務が縦に並んで読める
- 最後の画面に「このデモで変わったこと」「ほかにも、こんな業務に使えます」が出て、「相談する」で `/contact` に行く

```sh
npm test        # 単体テスト (ツアーの形式の検証・進み方・吹き出しの位置・ギャラリーの設定)
npm run build   # ビルド。取り込んだツアーの形式もここで検証する
```

## デモとガイドツアーの仕組み

ツアーはサイトの中では、画面の写し (WebP) と短いつなぎの動画 (mp4) だけです。デモのアプリをサイトから呼ぶことはないので、サイトを動かすだけで全部のツアーを見られます。AI の API などの従量課金のものは、撮影でも表示でも呼びません。
ツアーは各デモのリポジトリで Playwright が台本どおりに操作して撮影し (`tour/out/<slug>/` に `tour.json`・WebP・mp4 を書き出す)、それをこのリポジトリに取り込みます。

見る人は、枠を押して (または「次へ」で) 進みます。`tour.json` (形式 version 2。version 1 も表示できる) には次の項目を書けます。どれも省略でき、文言はデモ側の台本に書きます。

| 項目 | 画面での見え方 | 上限 |
| --- | --- | --- |
| `intro.problems` | 最初の画面の「こんな困りごとはありませんか」 | 4 件・各 40 字 |
| `steps[].working` | 押したあとの「AI が…しています」の演出 | 文言 30 字・500〜3000ms |
| `steps[].clip` | 押したあと、次の画面に移るまでのつなぎの動画 (`NN.mp4`、ステップの画像と同じ番号) | 8 秒・1.5MB・音声なし |
| `outro.results` | 最後の画面の「このデモで変わったこと」(これまで → AI と人で)。**数字は使わない** | 3 件・各 20 字 |
| `outro.alsoFor` | 最後の画面の「ほかにも、こんな業務に使えます」 | 4 件・各 30 字 |

ツアー 1 本の画像と動画は合わせて 8MB までです。進み方 (押す・演出・動画・連打や読み込めない動画の扱い) は `src/lib/tour/flow.ts` にあります。

```
デモのリポジトリ                         このリポジトリ
tour/src/<slug>.tour.ts (台本)
  └ npm run tour:capture ──→ tour/out/<slug>/ ──→ npm run tour:import ──→ src/tours/<slug>.json
                                                                             public/tours/<slug>/*.webp, *.mp4
                                                                             src/config/demos.ts に 1 件足す
```

| ギャラリーの slug | デモのリポジトリ | 中身 |
| --- | --- | --- |
| `drawing-layout-estimate` | `demo-floor-heating-planner` | 匿名化した受託案件のデモ。メーカー・品番・価格・図面はすべて架空 |
| `elevation-layout-quantity` | `demo-large-tile-layout` | 匿名化した受託案件のデモ。図面はプログラムで描いた架空図面 |
| `procurement-agent` | `ai-shiire` | One StepS の自社デモ。データは最初から架空 |
| `answer-and-improve` | `demo-support-assistant` | 匿名化した受託案件のデモ。資料・製品・型番・会話はすべて架空 |

各デモの動かし方とツアーの撮り方は、それぞれの README の「ガイドツアーの撮り方」にあります。デモのリポジトリは、このリポジトリと同じフォルダに並べて置く前提です (`../demo-floor-heating-planner` など)。

### ツアーを撮り直して取り込む

```sh
# 1. デモのリポジトリで撮影する (手順は各 README)
# 2. このリポジトリで取り込む
npm run tour:import -- ../demo-large-tile-layout/tour/out/elevation-layout-quantity
npm test && npm run build
```

取り込みには `ffprobe` (ffmpeg に入っている) が要ります。動画に音声トラックが無いことを確かめるためで、無いと取り込めません。大きさの上限を超えたときも止まります。

新しいデモを足すときは、取り込んだあと `src/config/demos.ts` に 1 件足します (タイトル・一行説明・業種タグ・カード画像・お問い合わせの種類)。
足したデモは、次の場所に自動で並びます。デモに気づいてもらえるよう、どれかから漏れていないかを画面で確かめてください。

- デモギャラリー (`/demos`)、トップページと製造業LP の「Demo」の節 (`src/components/demo/DemoShowcase.astro`)
- ヘッダーのメニューの「デモ」から行けるギャラリー
- 製造業LP の各ソリューションの「関連するデモ」: `solutions` にソリューションの id (`drawing-agent` など) を書いたときだけ。当てはまるソリューションがあれば書く。ボタン「デモ画面を見る」の行き先 (`ManufacturingSolution.astro` の `cta`) が仮の `/contact` のままなら、そのデモに変える

### 守っていること

- **撮影で AI の API を呼ばない**: どのデモも、記録した AI の結果を再生するモードで撮ります。各デモの撮影スクリプトは、再生モードでないと始まりません。
- **実名を写さない**: 匿名化したデモは、元の社名・品番・物件名などの禁止語の一覧と、画面の文字・入力欄・画像の代替テキストを照合し、1 語でもあれば撮影を止めます。禁止語の一覧は実名の一覧なので git に入れていません。撮り直す人は担当者から受け取ってください (置き場所は各デモの README)。
- **画像の中の文字は照合できない**: 撮った画像と動画は、人が目で確かめてから取り込みます。
- **サイト内の行き先だけ**: ツアーのボタンの行き先はサイト内のパスに限っています (取り込みとビルドで検証)。

## 構成

```
src/pages/demos/          デモギャラリー (index) とツアーのページ ([slug])
src/components/tour/      ツアーの再生部品 (TourPlayer.astro)・困りごと / 変わったこと / ほかの業務 (TourSummary.astro)
src/lib/tour/             ツアーの形式 (types)・検証 (validate)・進み方 (flow)・吹き出しの位置 (placement)
src/config/demos.ts       ギャラリーに載せるデモの一覧
src/tours/                取り込んだ tour.json
public/tours/             取り込んだ画面の写し (WebP)
scripts/import-tour.mjs   ツアーの取り込み (確かめる中身は import-tour-check.mjs)
src/components/ManufacturingSolution.astro  製造業LP の SOLUTION (画像は public/images/manufacturing/)
src/pages/kanri/          管理画面
src/lib/cms/storage.ts    保存先 (開発は data/、Vercel は Blob) の切り替え
scripts/migrate-to-blob.mjs  data/ を Vercel Blob へ移す
```

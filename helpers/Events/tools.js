/*!-======[ Module Imports ]======-!*/
const axios = 'axios'.import();
const { generateWAMessageFromContent } = 'baileys'.import();
const jimp = (await 'jimp'.import()).default || (await 'jimp'.import());
const { createCanvas, loadImage } = await '@napi-rs/canvas'.import();
const exifr = (await 'exifr'.import()).default || (await 'exifr'.import());

/*!-======[ Functions Imports ]======-!*/
const { musixSearch } = await (fol[2] + 'musixsearch.js').r();
const { transcribe } = await (fol[2] + 'transcribe.js').r();
const { tmpFiles } = await (fol[0] + 'tmpfiles.js').r();
const { catbox } = await (fol[0] + 'catbox.js').r();
const { TermaiCdn } = await (fol[0] + 'cdn.termai.js').r();
const { EncryptJs } = await (fol[2] + 'encrypt.js').r();
const { compressVideo, compressImage } = await './toolkit/ffmpeg.js'.r();
const { ensureConnected: ensureLivechart } = await (
  fol[2] + 'livechart.js'
).r();


async function compressCapcutPhoto(input, maxSide = 1920, quality = 82) {
  try {
    let buf = input;
    if (typeof input === 'string') {
      const b64 = input.startsWith('data:') ? input.slice(input.indexOf(',') + 1) : input;
      buf = Buffer.from(b64, 'base64');
    }
    if (!Buffer.isBuffer(buf) || !buf.length) return null;
    if (buf.length <= 900 * 1024) return buf;
    const img = await jimp.read(buf);
    const w = img.bitmap.width;
    const h = img.bitmap.height;
    const side = Math.max(w, h);
    if (side > maxSide) {
      const scale = maxSide / side;
      img.resize(Math.round(w * scale), Math.round(h * scale));
    }
    img.quality(quality);
    const out = await img.getBufferAsync(jimp.MIME_JPEG);
    return out.length < buf.length ? out : buf;
  } catch (e) {
    return null;
  }
}

async function combineGrid(imageBuffers, opts = {}) {
  const images = [];
  for (const buf of imageBuffers) {
    try {
      images.push(await loadImage(buf));
    } catch (e) {}
  }
  const N = images.length;
  if (N === 0) return null;
  if (N === 1) {
    const c = createCanvas(images[0].width, images[0].height);
    const ctx = c.getContext('2d');
    ctx.drawImage(images[0], 0, 0);
    return {
      buffer: await c.encode('jpeg', 85),
      width: images[0].width,
      height: images[0].height,
    };
  }

  const spacing = opts.spacing ?? 20;
  const margin = opts.margin ?? 20;
  const bgColor = opts.bgColor ?? '#ffffff';

  let numCols = opts.cols;
  if (!numCols) {
    if (N === 2 || N === 3 || N === 4) {
      numCols = 2;
    } else if (N <= 9) {
      numCols = 3;
    } else {
      numCols = Math.ceil(Math.sqrt(N));
    }
  }

  if (opts.layout === 'v' || opts.layout === 'vertical') {
    numCols = 1;
  } else if (opts.layout === 'h' || opts.layout === 'horizontal') {
    numCols = N;
  }

  const rows = [];
  for (let i = 0; i < N; i += numCols) {
    rows.push(images.slice(i, i + numCols));
  }

  const processedRows = [];
  for (const row of rows) {
    const maxH = Math.max(...row.map((img) => img.height));
    const targetH = Math.min(maxH, 1600);
    const rowImgs = [];
    let totalW = 0;

    for (const img of row) {
      const origW = img.width;
      const origH = img.height;
      const ratio = origW / origH;
      const newW = Math.max(1, Math.round(targetH * ratio));
      rowImgs.push({ img, w: newW, h: targetH });
      totalW += newW;
    }
    totalW += (row.length - 1) * spacing;
    processedRows.push({ imgs: rowImgs, width: totalW, height: targetH });
  }

  const maxRowW = Math.max(...processedRows.map((r) => r.width));
  const totalRowH = processedRows.reduce((sum, r) => sum + r.height, 0);
  const canvasW = maxRowW + margin * 2;
  const canvasH = totalRowH + (processedRows.length - 1) * spacing + margin * 2;

  const MAX_DIM = 2560;
  let finalW = canvasW;
  let finalH = canvasH;
  let scale = 1;
  if (finalW > MAX_DIM || finalH > MAX_DIM) {
    scale = MAX_DIM / Math.max(finalW, finalH);
    finalW = Math.round(finalW * scale);
    finalH = Math.round(finalH * scale);
  }

  const canvas = createCanvas(finalW, finalH);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, finalW, finalH);

  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  let currY = margin;
  for (const row of processedRows) {
    const offsetX = margin + Math.round((maxRowW - row.width) / 2);
    let currX = offsetX;
    for (const item of row.imgs) {
      ctx.drawImage(item.img, currX, currY, item.w, item.h);
      currX += item.w + spacing;
    }
    currY += row.height + spacing;
  }

  const buffer = await canvas.encode('jpeg', 80);
  return {
    buffer,
    width: finalW,
    height: finalH,
  };
}

function toDms(val, isLat) {
  if (val === undefined || val === null || isNaN(val)) return '-';
  const ref = isLat ? (val >= 0 ? 'N' : 'S') : val >= 0 ? 'E' : 'W';
  const absVal = Math.abs(val);
  const d = Math.floor(absVal);
  const m = Math.floor((absVal - d) * 60);
  const s = (((absVal - d) * 60 - m) * 60).toFixed(2);
  return `${d}° ${m}' ${s}" ${ref}`;
}

function formatDate(dateVal, offset) {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const offsetStr = offset ? ` (UTC${offset})` : '';
    return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}${offsetStr}`;
  } catch (_) {
    return String(dateVal);
  }
}

/*!-======[ Default Export Function ]======-!*/
export default async function on({ cht, Exp, store, ev, is }) {
  let infos = Data.infos;
  let { sender, id } = cht;
  const { func } = Exp;

  ev.on(
    {
      cmd: ['compress', 'kompres'],
      listmenu: ['compress'],
      tag: 'tools',
      energy: 10,
      media: {
        type: ['image', 'video'],
      },
    },
    async ({ media }) => {
      const _key = keys[sender];
      await cht.edit(infos.tools.compress.start, _key, true);
      const isVideo = !!(
        is?.video ||
        is?.quoted?.video ||
        cht.type === 'video'
      );

      if (isVideo) {
        let lastEditTime = 0;
        let spinnerIndex = 0;

        try {
          const res = await compressVideo(media, async (progress) => {
            const now = Date.now();
            if (now - lastEditTime >= 5000) {
              lastEditTime = now;
              const sp = Data.spinner[spinnerIndex++ % Data.spinner.length];
              const formatTime = (sec) => {
                const m = Math.floor(sec / 60)
                  .toString()
                  .padStart(2, '0');
                const s = Math.floor(sec % 60)
                  .toString()
                  .padStart(2, '0');
                return `${m}:${s}`;
              };
              const remainingStr =
                progress.remainingSeconds > 60
                  ? `${Math.floor(progress.remainingSeconds / 60)}m ${progress.remainingSeconds % 60}s`
                  : `${progress.remainingSeconds}s`;
              const bar = func.progressBar(progress.percentage);
              const text = infos.tools.compress.progress(
                sp,
                progress.percentage,
                bar,
                formatTime(progress.processedSeconds),
                formatTime(progress.duration),
                progress.speed,
                remainingStr
              );
              await cht.edit(text, _key, true);
            }
          });

          const caption = infos.tools.compress.successVideo(
            func.formatBytes(res.originalSize),
            func.formatBytes(res.compressedSize),
            func.formatBytes(Math.abs(res.savedSize)),
            res.savedPercent,
            `${res.duration.toFixed(0)}s`
          );

          await Exp.sendMessage(
            id,
            { video: res.buffer, caption },
            { quoted: cht }
          );
        } catch (err) {
          console.error(err);
          await cht.reply(infos.tools.compress.failed);
        }
      } else {
        try {
          const res = await compressImage(media);
          const caption = infos.tools.compress.successImage(
            func.formatBytes(res.originalSize),
            func.formatBytes(res.compressedSize),
            func.formatBytes(Math.abs(res.savedSize)),
            res.savedPercent
          );

          await Exp.sendMessage(
            id,
            { image: res.buffer, caption },
            { quoted: cht }
          );
        } catch (err) {
          console.error(err);
          await cht.reply(infos.tools.compress.failed);
        }
      }
    }
  );

  ev.on(
    {
      cmd: ['remini', 'hd'],
      listmenu: ['remini', 'hd'],
      tag: 'tools',
      energy: 30,
      media: {
        type: ['image'],
      },
    },
    async ({ media }) => {
      const _key = keys[sender];
      await cht.edit('Bntr...', _key);
      let tph = await TermaiCdn(await func.minimizeImage(media));
      await cht.edit('Processing...', _key);
      let res = (
        await fetch(
          api.xterm.url +
            '/api/tools/remini?url=' +
            tph +
            '&key=' +
            api.xterm.key
        ).then((a) => a.json())
      ).data;
      await Exp.sendMessage(
        id,
        { image: { url: res.url }, caption: `Response Time: ${res.run_Time}` },
        { quoted: cht }
      );
    }
  );

  ev.on(
    {
      cmd: ['tmpfile', 'tmpfiles'],
      listmenu: ['tmpfiles'],
      tag: 'tools',
      energy: 5,
      media: {
        type: ['image', 'sticker', 'audio', 'video'],
      },
    },
    async ({ media }) => {
      let tmp = await tmpFiles(media);
      await cht.edit(tmp, keys[sender]);
    }
  );

  ev.on(
    {
      cmd: ['catbox'],
      listmenu: ['catbox'],
      tag: 'tools',
      energy: 5,
      media: {
        type: ['image', 'sticker', 'audio', 'video', 'document'],
      },
    },
    async ({ media }) => {
      let tmp = await catbox(media);
      await cht.edit(tmp, keys[sender]);
    }
  );
  ev.on(
    {
      cmd: ['tourl'],
      listmenu: ['tourl', 'termaicdn'],
      tag: 'tools',
      energy: 5,
      media: {
        type: ['image', 'sticker', 'audio', 'video', 'document'],
      },
    },
    async ({ media }) => {
      let tmp = await TermaiCdn(media);
      await cht.edit(tmp, keys[sender]);
    }
  );

  ev.on(
    {
      cmd: [
        'img2prompt',
        'tomprompt',
        'imgtoprompt',
        'imagetoprompt',
        'image2prompt',
      ],
      listmenu: ['img2prompt'],
      tag: 'tools',
      energy: 28,
      media: {
        type: ['image'],
      },
    },
    async ({ media }) => {
      await cht.edit('Bntr...', keys[sender]);
      let tph = await TermaiCdn(await func.minimizeImage(media));
      let dsc = await fetch(
        `${api.xterm.url}/api/img2txt/instant-describe?url=${tph}&key=${api.xterm.key}`
      ).then((response) => response.json());
      cht.reply(dsc.prompt);
    }
  );
  ev.on(
    {
      cmd: ['enhance', 'upscale'],
      listmenu: ['enhance', 'enhance list'],
      tag: 'tools',
      energy: 35,
      continue: true,
      media: {
        type: ['image'],
      },
    },
    async ({ media, continue: _continue }) => {
      const _key = keys[sender];
      let type = cht.q ? cht.q : 'stdx4';
      if (cht.q == 'list') return cht.reply(infos.tools.enhance);
      if (
        cht.q &&
        ![
          'phox2',
          'phox4',
          'anix2',
          'anix4',
          'stdx2',
          'stdx4',
          'cf',
          'text',
        ].includes(cht.q)
      )
        return cht.reply(
          'Type tidak ada! mungkin salah ketik!\n\n' + infos.tools.enhance
        );
      let ok = await _continue();
      if (!ok) return;
      await cht.edit('Uploading image...', _key, true);
      let imgurl = await TermaiCdn(await func.minimizeImage(media));
      let ai = await fetch(
        `${api.xterm.url}/api/tools/enhance/createTask?url=${imgurl}&type=${type}&key=${api.xterm.key}`
      ).then((response) => response.json());

      if (!ai.status) return cht.reply(ai.cht);
      while (true) {
        try {
          let s = await fetch(
            `${api.xterm.url}/api/tools/enhance/taskStatus?id=${ai.id}`
          ).then((response) => response.json());
          if (!s.status)
            return cht.reply(`Status: ${s?.status}\nMessage: Failed!`);
          let pVal = parseFloat(s?.progress) || 0;
          await cht.edit(
            `Status: ${s?.status}\n> \`[${func.progressBar(pVal)}] ${s?.progress}%\``,
            _key,
            true
          );
          if (s.task_status == 'failed') {
            return cht.reply(s.task_status);
          }
          if (s.task_status == 'done') {
            await Exp.sendMessage(
              id,
              { image: { url: s.output } },
              { quoted: cht }
            );
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 3000));
        } catch (e) {
          await cht.reply('TypeErr:' + e.message);
          break;
        }
      }
    }
  );

  ev.on(
    {
      cmd: ['ss', 'ssweb'],
      listmenu: ['ssweb'],
      tag: 'tools',
      energy: 7.5,
      urls: {
        msg: true,
      },
    },
    async () => {
      let q = is.quoted?.url || is.url;
      Exp.sendMessage(
        id,
        {
          image: {
            url:
              'https://image.thum.io/get/width/1900/crop/1000/fullpage/' + q[0],
          },
          caption: `Result✔️`,
        },
        { quoted: cht.reaction || cht }
      );
    }
  );

  ev.on(
    {
      cmd: [
        'musixsearch',
        'searchmusic',
        'whatmusic',
        'searchsong',
        'musicrecognition',
      ],
      listmenu: ['whatmusic'],
      tag: 'tools',
      energy: 10,
      media: {
        type: ['audio'],
      },
    },
    async ({ media }) => {
      await cht.edit('Bntar tak dengerin dulu...', keys[sender]);
      musixSearch(media).then((a) => cht.reply(a));
    }
  );

  ev.on(
    {
      cmd: ['audio2text', 'audio2txt', 'transcribe'],
      listmenu: ['transcribe'],
      tag: 'tools',
      energy: 25,
      media: {
        type: ['audio'],
      },
    },
    async ({ media }) => {
      transcribe(media).then((a) => cht.reply(a.text));
    }
  );

  ev.on(
    {
      cmd: ['getchid', 'getchannelid', 'getsaluranid', 'getidsaluran'],
      listmenu: ['getchid'],
      tag: 'tools',
      energy: 10,
      args: 'Kirimkan link ch nya!',
      //isQuoted: 'Reply pesan yang diteruskan dari saluran!',
    },
    async ({ args }) => {
      try {
        /*
        let res = (await store.loadMessage(id, cht.quoted.stanzaId)).message[
          cht.quoted.type
        ].contextInfo.forwardedNewsletterMessageInfo;
        if (!res) return cht.reply('Gagal, id saluran mungkin tidak tersedia');
        cht.edit(
          `[ *📡ID SALURAN/CH* ]` +
            `\nID Saluran: ${res.newsletterJid}` +
            `\nID Pesan: ${res.serverMessageId}`,
          keys[sender]
        );
        */

        let _id = args.match(/channel\/([^\/]+)/)?.[1];
        let d = await Exp.newsletterMetadata('invite', _id);

        let meta = d?.thread_metadata || {};

        let name = meta?.name?.text || '-';
        let desc = meta?.description?.text || '-';
        let subs = meta?.subscribers_count || '0';
        let verif =
          meta?.verification === 'VERIFIED'
            ? '✔️ Terverifikasi'
            : 'Tidak terverifikasi';
        let invite = meta?.invite || '-';
        let handle = meta?.handle || '-';
        let reaction = meta?.settings?.reaction_codes?.value || '-';
        let created = meta?.creation_time
          ? new Date(Number(meta.creation_time) * 1000).toLocaleString('id-ID')
          : '-';

        let text = `🆔 ID: ${d?.id || '-'}
📝 Nama: ${name}
🔖 Status: ${verif}
👥 Pengikut: ${subs}

🔗 Invite Code: ${invite}
#️⃣ Handle: ${handle}
💬 Reaction Setting: ${reaction}
⏱ Dibuat Pada: ${created}

📄 Deskripsi:
${desc}
`;

        let imageMessage = null;
        if (meta.preview?.direct_path) {
          imageMessage = await func
            .uploadToServer(
              'https://mmg.whatsapp.net' + meta.preview.direct_path
            )
            .catch(() => null);
        }
        if (!imageMessage) {
          imageMessage = await func
            .uploadToServer(fol[3] + 'bell.jpg')
            .catch(() => null);
        }

        if (cfg.button && imageMessage) {
          let _m = {
            interactiveMessage: {
              header: {
                title: '',
                imageMessage,
                hasMediaAttachment: true,
              },
              body: {
                text: '📡 Informasi Channel'.font('bold'),
              },
              footer: {
                text,
              },
              nativeFlowMessage: {
                buttons: [
                  {
                    name: 'cta_copy',
                    buttonParamsJson: {
                      display_text: name,
                      id: 'bahlil',
                      copy_code: d?.id,
                    }.String(),
                  },
                ],
              },
              contextInfo: {
                stanzaId: cht.key.id,
                participant: cht.key.participant,
                quotedMessage: cht,
              },
            },
          };
          return Exp.relayMessage(cht.id, _m, {});
        }
        if (keys[sender]) {
          await cht.edit('📡 Informasi Channel\n\n' + text, keys[sender]);
        } else {
          await cht.reply('📡 Informasi Channel\n\n' + text);
        }
      } catch (e) {
        cht.reply('Error get Channel id' + e.message);
      }
    }
  );

  ev.on(
    {
      cmd: ['colong', 'c'],
      listmenu: ['colong'],
      tag: 'tools',
      premium: true,
      isQuoted:
        'Reply pesan yang ingin anda colong(pesan button, sticker, document, atau pesan apaapun itu)!',
    },
    async ({ cht }) => {
      try {
        if (!cht.quoted) return;
        let res = ((await store.loadMessage(cht.id, cht.quoted.stanzaId)) || {})
          ?.message;
        if (!res)
          return cht.reply(
            'Pesan tersebut tidak ada dalam store!, pesan tersebut mungkin di kirimkan sebelum bot di restart'
          );
        let evaled = `Exp.relayMessage(cht.id, ${JSON.stringify(res, null, 2)}, {})`;

        let random = Math.floor(Math.random() * 10000);
        await eval(`ev.on({ 
             cmd: ['${random}'],
             listmenu: ['${random}'],
             tag: 'other'
         }, async({ cht }) => {
             ${evaled}
         })`);
        await sleep(3000);
        await cht.reply(
          `Code telah dikirimkan melalui chat pribadi!. Ketik .${random} Untuk melihat hasil`
        );
        await sleep(3000);
        await Exp.sendMessage(sender, { text: evaled }, { quoted: cht });
      } catch (e) {
        console.log(cht.quoted);
      }
    }
  );

  ev.on(
    {
      cmd: ['vocalremover', 'stems'],
      listmenu: ['vocalremover'],
      tag: 'tools',
      energy: 50,
      media: {
        type: ['audio'],
        msg: 'Mana audionya?',
      },
    },
    async ({ media }) => {
      await cht.edit('Tunggu ya, sabar', keys[sender]);
      let response = await fetch(
        `${api.xterm.url}/api/audioProcessing/stems?key=${api.xterm.key}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
          },
          body: media,
        }
      );
      let a = (await response.json()).data;
      await Exp.sendMessage(
        id,
        { audio: { url: a[0].link }, mimetype: 'audio/mpeg' },
        { quoted: cht }
      );
      await Exp.sendMessage(
        id,
        { audio: { url: a[1].link }, mimetype: 'audio/mpeg' },
        { quoted: cht }
      );
    }
  );

  ev.on(
    {
      cmd: ['enc', 'encryptjs', 'encrypt'],
      listmenu: ['encryptjs'],
      tag: 'tools',
      args: 'Mana code js nya?',
      energy: 2,
    },
    async () => {
      let res = await EncryptJs(cht.q);
      Exp.sendMessage(
        cht.id,
        {
          document: Buffer.from(res.data),
          mimetype: 'application/javascript',
          fileName: 'encrypt.js',
        },
        { quoted: cht }
      );
    }
  );

  ev.on(
    {
      cmd: ['removebg'],
      listmenu: ['removebg'],
      tag: 'tools',
      energy: 15,
      media: {
        type: ['image'],
      },
    },
    async ({ media }) => {
      const _key = keys[sender];
      await cht.edit('Bntr...', _key);
      let tph = await TermaiCdn(await func.minimizeImage(media));
      await cht.edit('Processing...', _key);
      let res = (
        await fetch(
          api.xterm.url +
            '/api/tools/image-removebg?url=' +
            tph +
            '&key=' +
            api.xterm.key
        ).then((a) => a.json())
      ).data;
      await Exp.sendMessage(id, { image: { url: res.url } }, { quoted: cht });
    }
  );

  ev.on(
    {
      cmd: ['objectdetection'],
      listmenu: ['objectdetection'],
      tag: 'tools',
      energy: 15,
      media: {
        type: ['image'],
      },
    },
    async ({ media }) => {
      const _key = keys[sender];
      await cht.edit('Bntr...', _key);
      let tph = await TermaiCdn(await func.minimizeImage(media));
      await cht.edit('Processing...', _key);
      let res = await fetch(
        api.xterm.url +
          '/api/tools/object-detection?url=' +
          tph +
          '&key=' +
          api.xterm.key
      ).then((a) => a.json());
      let result = `Status: ${res.status}\n`;
      result += `Image URL: ${res.url}\n\n`;

      res.DetectedObjects.forEach((object, index) => {
        result += `Object ${index + 1}:\n`;
        result += `  Label  : ${object.Label}\n`;
        result += `  Score  : ${(object.Score * 100).toFixed(2)}%\n`;
        result += `  Bounds :\n`;
        result += `    X     : ${object.Bounds.X}\n`;
        result += `    Y     : ${object.Bounds.Y}\n`;
        result += `    Width : ${object.Bounds.Width}\n`;
        result += `    Height: ${object.Bounds.Height}\n\n`;
      });
      await Exp.sendMessage(
        id,
        { image: { url: res.url }, caption: result },
        { quoted: cht }
      );
    }
  );

  ev.on(
    {
      cmd: ['hextorgba', 'rgbatohex', 'change'],
      listmenu: ['hextorgba', 'rgbatohex'],
      tag: 'tools',
      args: 'Sertakan rgba atau hex untuk di konversi?',
      energy: 2,
    },
    async ({ args }) => {
      let [r, g, b, a] = args.match(/\((.*?)\)/)[1].split(',');
      if (/rgb/.test(args)) return cht.reply(func.rgbaToHex(r, g, b, a));
      func.hexToRgba(args);
    }
  );

  ev.on(
    {
      cmd: ['rch'],
      listmenu: ['rch'],
      tag: 'tools',
      energy: 110,
      args: 'Kirimkan link pesan channelnya!',
      premium: true,
      urls: {
        formats: ['https://whatsapp.com/channel/'],
        msg: true,
      },
    },
    async ({ args, cht, urls }) => {
      try {
        const url = new URL(urls[0]);
        const [, , _id, server_id] = url.pathname.split('/');
        let d = await Exp.newsletterMetadata('invite', _id);
        const reaction = args.match(
          /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu
        ) || ['😂', '😢', '👍', '😯', '🙏', '❤️'];

        let newsletterId = d.id;
        if (typeof ensureLivechart === 'function') {
          await ensureLivechart(5000);
        }
        cht.reply(
          (
            await {
              newsletterId,
              server_id,
              reaction,
            }.newsletterReact()
          ).String()
        );
      } catch (e) {
        console.error(e);
        cht.reply('❌ Terjadi error melakukan react.');
      }
    }
  );
  ev.on(
    {
      cmd: ['sitekey', 'getsitekey', 'sitekeyfinder'],
      listmenu: ['sitekey'],
      tag: 'tools',
      energy: 15,
      urls: {
        msg: true,
      },
    },
    async () => {
      let q = is.quoted?.url || is.url;
      let targetUrl = q[0];
      await cht.edit('🔍 Scanning sitekey...', keys[sender]);
      let res = await fetch(
        `${api.xterm.url}/api/tools/sitekey_finder?key=${api.xterm.key}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: targetUrl }),
        }
      ).then((a) => a.json());
      if (res.status && res.data) {
        cht.reply(infos.tools.sitekey.result(res.data, res.details || {}));
      } else if (res.details && res.msg?.includes('busy')) {
        cht.reply(infos.tools.sitekey.busy);
      } else {
        cht.reply(infos.tools.sitekey.notFound(res.details || {}));
      }
    }
  );

  ev.on(
    {
      cmd: ['grid', 'fotogrid', 'gridfoto'],
      listmenu: ['grid'],
      tag: 'tools',
      energy: 10,
    },
    async ({ media, args }) => {
      const key = 'grid';
      const time = 60000 * 10;
      const usr = cht.sender.split('@')[0];
      let db =
        func.archiveMemories.getItem(usr, key) ||
        func.archiveMemories.getItem(cht.sender, key);
      if (typeof db !== 'object' || !db) db = null;

      if (db && Date.now() - (db.last || 0) >= time) {
        func.archiveMemories.delItem(usr, key);
        func.archiveMemories.delItem(cht.sender, key);
        db = null;
      }

      async function save(_db) {
        _db.last = Date.now();
        _db.exp = Date.now() + time;
        func.archiveMemories.setItem(usr, key, _db);
        func.archiveMemories.setItem(cht.sender, key, _db);
      }

      async function clearSession() {
        func.archiveMemories.delItem(usr, key);
        func.archiveMemories.delItem(cht.sender, key);
      }

      let inputVal = (
        cht.cmd ? args || cht.q || '' : args || cht.q || cht.msg || ''
      ).trim();
      let lower = inputVal.toLowerCase();
      let isDone =
        ['y', 'ya', 'done', 'lanjut', 'gas', 'ok', 'mulai', 'gabung'].includes(
          lower
        ) ||
        lower.startsWith('y ') ||
        lower.startsWith('done ') ||
        lower.startsWith('gabung ');
      let isCancel = ['cancel', 'batal', 'reset', 'clear', 'stop'].includes(
        lower
      );

      const img =
        is.quoted?.image ||
        is.image ||
        /image/i.test(cht.mime || cht.mimetype || '') ||
        /image/i.test(cht.quoted?.mimetype || '');
      let imageBuffer = null;
      if (media && Buffer.isBuffer(media)) {
        imageBuffer = media;
      } else if (img) {
        try {
          imageBuffer = await (is.image ||
          /image/i.test(cht.mime || cht.mimetype || '')
            ? cht.download()
            : is.quoted?.image || /image/i.test(cht.quoted?.mimetype || '')
              ? cht.quoted.download
                ? cht.quoted.download()
                : cht.download
                  ? cht.download()
                  : null
              : null);
        } catch (e) {}
      }

      if (isCancel) {
        if (db) {
          await clearSession();
          return cht.reply(infos.tools.grid.cancelled);
        }
        return cht.reply(infos.tools.grid.noSession);
      }

      if (isDone && db) {
        let imgs = db.images || [];
        if (imgs.length < 2) {
          let sent = await cht.reply(infos.tools.grid.needMore);
          if (sent?.key?.id) {
            db.messages_id.push(sent.key.id);
            await save(db);
          }
          return;
        }

        let waitMsg = await cht.reply(infos.tools.grid.processing(imgs.length));
        let waitKey = waitMsg?.key || waitMsg;

        try {
          let opts = {};
          if (lower.includes('black') || lower.includes('hitam')) {
            opts.bgColor = '#000000';
          }
          if (lower.includes('v') || lower.includes('vertical')) {
            opts.layout = 'v';
          } else if (lower.includes('h') || lower.includes('horizontal')) {
            opts.layout = 'h';
          }
          let colMatch = lower.match(/(?:cols?|kolom|\b)(\d+)\b/);
          if (colMatch && parseInt(colMatch[1], 10) > 0) {
            opts.cols = parseInt(colMatch[1], 10);
          }

          let buffers = imgs.map((b64) => Buffer.from(b64, 'base64'));
          let res = await combineGrid(buffers, opts);
          if (!res) {
            return cht.edit(infos.tools.grid.failed('Buffer invalid'), waitKey);
          }

          let outBuffer = res.buffer;
          if (outBuffer.length > 2 * 1024 * 1024) {
            try {
              const compRes = await compressImage(outBuffer, { format: 'jpg' });
              if (compRes?.buffer && compRes.buffer.length > 0) {
                outBuffer = compRes.buffer;
              }
            } catch (ce) {}
          }

          await clearSession();
          let caption = infos.tools.grid.success(
            imgs.length,
            res.width,
            res.height
          );
          await Exp.sendMessage(
            cht.id,
            { image: outBuffer, caption },
            { quoted: cht }
          );
        } catch (e) {
          await cht.edit(infos.tools.grid.failed(e.message), waitKey);
        }
        return;
      }

      if (imageBuffer) {
        if (!db || typeof db !== 'object') {
          db = {
            images: [],
            messages_id: [],
            last: Date.now(),
            exp: Date.now() + time,
          };
        }
        db.images ??= [];
        db.messages_id ??= [];

        const maxPhotos = 20;
        if (db.images.length >= maxPhotos) {
          let sent = await cht.reply(infos.tools.grid.maxLimit(maxPhotos));
          if (sent?.key?.id) {
            db.messages_id.push(sent.key.id);
            await save(db);
          }
          return;
        }

        db.images.push(imageBuffer.toString('base64'));
        await save(db);

        let sentMsg = await cht.reply(infos.tools.grid.added(db.images.length));
        if (sentMsg?.key?.id) {
          db.messages_id.push(sentMsg.key.id);
          await save(db);
        }
        return;
      }

      if (!db) {
        return cht.reply(infos.tools.grid.help);
      }

      let sentStatus = await cht.reply(
        infos.tools.grid.added(db.images.length)
      );
      if (sentStatus?.key?.id) {
        db.messages_id.push(sentStatus.key.id);
        await save(db);
      }
    }
  );

  ev.on(
    {
      cmd: [
        'trackfoto',
        'trakfoto',
        'trackimg',
        'exiffoto',
        'cekexif',
        'locfoto',
      ],
      listmenu: ['trackfoto', 'cekexif', 'locfoto'],
      tag: 'tools',
      energy: 15,
      premium: true,
    },
    async ({ cht, args, urls }) => {
      let userNum = (cht.sender || sender).split('@')[0];
      let isPremium = (Data.users[userNum]?.premium?.time || 0) >= Date.now();
      if (!isPremium && !is.owner && !is.coowner) {
        return cht.reply(
          Data.infos?.events?.onlyPremiumBody ||
            'Fitur ini khusus untuk pengguna premium!'
        );
      }

      let qMsg = cht.quoted;
      let qMime = qMsg?.mimetype || qMsg?.mime || '';
      let isQuotedImage =
        is.quoted?.image || /image\/(jpeg|jpg|png|webp|heic)/i.test(qMime);
      let isQuotedDoc =
        is.quoted?.document ||
        (/document/i.test(qMsg?.mtype || '') &&
          (/image/i.test(qMime) ||
            /\.(jpg|jpeg|png|heic|webp)$/i.test(
              qMsg?.filename || qMsg?.fileName || ''
            )));
      let isSelfImage =
        is.image ||
        /image\/(jpeg|jpg|png|webp|heic)/i.test(cht.mime || cht.mimetype || '');
      let isSelfDoc =
        is.document ||
        (/document/i.test(cht.type || '') &&
          (/image/i.test(cht.mime || cht.mimetype || '') ||
            /\.(jpg|jpeg|png|heic|webp)$/i.test(
              cht.filename || cht.fileName || ''
            )));

      let urlMatch = (args || cht.q || '').match(
        /https?:\/\/[^\s]+(?:\.jpg|\.jpeg|\.png|\.webp|\.heic|[^\s]*)/i
      );
      let inputUrl = urls && urls[0] ? urls[0] : urlMatch ? urlMatch[0] : null;

      if (
        !isQuotedImage &&
        !isQuotedDoc &&
        !isSelfImage &&
        !isSelfDoc &&
        !inputUrl
      ) {
        return cht.reply(infos.tools.trackfoto.help(cht.prefix, cht.cmd));
      }

      await cht.reply(infos.tools.trackfoto.wait);

      let imageBuffer = null;
      try {
        if (inputUrl) {
          let res = await axios.get(inputUrl, {
            responseType: 'arraybuffer',
            timeout: 20000,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
          });
          imageBuffer = Buffer.from(res.data);
        } else if (isQuotedImage || isQuotedDoc) {
          imageBuffer = await (cht.quoted.download
            ? cht.quoted.download()
            : null);
        } else if (isSelfImage || isSelfDoc) {
          imageBuffer = await (cht.download ? cht.download() : null);
        }
      } catch (errDl) {
        let errStr = String(errDl?.message || errDl);
        if (/bad decrypt/i.test(errStr)) {
          return cht.reply(
            infos.tools.trackfoto.badDecrypt(cht.prefix, cht.cmd)
          );
        }
        return cht.reply(infos.tools.trackfoto.downloadFailed(errStr));
      }

      if (
        !imageBuffer ||
        !Buffer.isBuffer(imageBuffer) ||
        imageBuffer.length === 0
      ) {
        return cht.reply(infos.tools.trackfoto.noBuffer);
      }

      let meta = null;
      try {
        meta = await exifr.parse(imageBuffer, {
          tiff: true,
          xmp: true,
          icc: true,
          iptc: true,
          jfif: true,
          exif: true,
          gps: true,
        });
      } catch (errExif) {
        return cht.reply(
          infos.tools.trackfoto.parseFailed(errExif?.message || errExif)
        );
      }

      if (!meta || Object.keys(meta).length === 0) {
        return cht.reply(infos.tools.trackfoto.noMeta);
      }

      let make = meta.Make || '-';
      let model = meta.Model || '-';
      let software = meta.Software || meta.HostComputer || '-';
      let lens = meta.LensModel || meta.LensInfo || '-';
      let dateOriginal =
        meta.DateTimeOriginal || meta.CreateDate || meta.ModifyDate;
      let offsetTime = meta.OffsetTimeOriginal || meta.OffsetTime || '';
      let formattedDate = formatDate(dateOriginal, offsetTime);

      let iso = meta.ISO || meta.ISOSpeedRatings || '-';
      let fNumber = meta.FNumber
        ? `f/${meta.FNumber}`
        : meta.ApertureValue
          ? `f/${Number(meta.ApertureValue).toFixed(1)}`
          : '-';
      let focalLength = meta.FocalLength ? `${meta.FocalLength} mm` : '-';
      let focalLength35 = meta.FocalLengthIn35mmFormat
        ? `${meta.FocalLengthIn35mmFormat} mm`
        : '-';
      let exposureTime = meta.ExposureTime
        ? meta.ExposureTime < 1
          ? `1/${Math.round(1 / meta.ExposureTime)}s`
          : `${meta.ExposureTime}s`
        : '-';
      let width = meta.ExifImageWidth || meta.ImageWidth || '-';
      let height = meta.ExifImageHeight || meta.ImageHeight || '-';

      let lat =
        typeof meta.latitude === 'number'
          ? meta.latitude
          : meta.GPSLatitude
            ? meta.GPSLatitudeRef === 'S'
              ? -Math.abs(meta.GPSLatitude)
              : Math.abs(meta.GPSLatitude)
            : null;
      let lon =
        typeof meta.longitude === 'number'
          ? meta.longitude
          : meta.GPSLongitude
            ? meta.GPSLongitudeRef === 'W'
              ? -Math.abs(meta.GPSLongitude)
              : Math.abs(meta.GPSLongitude)
            : null;
      let altitude =
        meta.GPSAltitude !== undefined
          ? `${Number(meta.GPSAltitude).toFixed(1)} m dpl`
          : '-';
      let hasGps = lat !== null && lon !== null && !isNaN(lat) && !isNaN(lon);

      let locationName = 'Lokasi GPS Foto';
      let addressText = 'Tidak ada koordinat GPS';
      let mapsUrl = '';

      if (hasGps) {
        mapsUrl = `https://www.google.com/maps?q=${lat},${lon}`;
        try {
          let geoRes = await axios.get(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
            {
              headers: {
                'User-Agent': 'Experimental-Bell-Bot/1.0 (contact@termai.cc)',
              },
              timeout: 6000,
            }
          );
          if (geoRes.data && geoRes.data.display_name) {
            addressText = geoRes.data.display_name;
            locationName =
              geoRes.data.name ||
              (geoRes.data.address &&
                (geoRes.data.address.road ||
                  geoRes.data.address.city ||
                  geoRes.data.address.town)) ||
              'Lokasi Terlacak';
          }
        } catch (errGeo) {
          addressText =
            'Gagal memuat alamat detail (OpenStreetMap timeout). Silakan cek via Google Maps.';
        }
      }

      let report = infos.tools.trackfoto.result({
        make,
        model,
        software,
        lens,
        width,
        height,
        fNumber,
        focalLength,
        focalLength35,
        iso,
        exposureTime,
        formattedDate,
        hasGps,
        lat,
        lon,
        latDms: toDms(lat, true),
        lonDms: toDms(lon, false),
        altitude,
        addressText,
        mapsUrl,
      });

      await Exp.sendMessage(cht.id, { text: report }, { quoted: cht });

      if (hasGps) {
        try {
          await Exp.sendMessage(
            cht.id,
            {
              location: {
                degreesLatitude: lat,
                degreesLongitude: lon,
                name: locationName,
                address: addressText,
              },
            },
            { quoted: cht }
          );
        } catch (errLoc) {
          console.error(errLoc);
        }
      }
    }
  );

  const getCapcutTemplates = async (forceRefresh = false) => {
    let cache = global._capcutTemplatesCache;
    let now = Date.now();
    if (
      !forceRefresh &&
      cache &&
      Array.isArray(cache.data) &&
      now - (cache.lastFetch || 0) < 300000
    ) {
      return cache.data;
    }
    try {
      let listRes = await fetch(
        `${api.xterm.url}/api/tools/capcut?action=list-template&key=${api.xterm.key}`
      ).then((r) => r.json());
      let templates = listRes?.data || [];
      if (Array.isArray(templates) && templates.length > 0) {
        global._capcutTemplatesCache = {
          data: templates,
          lastFetch: now,
        };
      }
      return templates;
    } catch (e) {
      if (cache && Array.isArray(cache.data)) return cache.data;
      return [];
    }
  };

  ev.on(
    {
      cmd: ['capcut', 'cc'],
      listmenu: ['capcut <url/id>'],
      tag: 'tools',
      energy: 50,
      continue: true,
      premium: true,
      isPremium: true,
    },
    async ({ media, args, continue: _continue }) => {
      const key = 'capcut';
      const time = 60000 * 15;
      const usr = cht.sender.split('@')[0];
      let isdb =
        func.archiveMemories.getItem(usr, key) ||
        func.archiveMemories.getItem(cht.sender, key);

      let db = isdb;
      if (db && Date.now() - (db.last || 0) >= time) {
        func.archiveMemories.delItem(usr, key);
        func.archiveMemories.delItem(cht.sender, key);
        db = null;
      }

      async function save(_db) {
        _db.last = Date.now();
        func.archiveMemories.setItem(usr, key, _db);
        func.archiveMemories.setItem(cht.sender, key, _db);
      }

      async function clearSession() {
        func.archiveMemories.delItem(usr, key);
        func.archiveMemories.delItem(cht.sender, key);
      }

      global._userCapcutLocks = global._userCapcutLocks || new Map();
      const runUserLocked = async (fn) => {
        const prev = global._userCapcutLocks.get(usr) || Promise.resolve();
        const next = prev.catch(() => {}).then(fn);
        global._userCapcutLocks.set(usr, next);
        try {
          return await next;
        } finally {
          if (global._userCapcutLocks.get(usr) === next) {
            global._userCapcutLocks.delete(usr);
          }
        }
      };

      let inputVal = (
        cht.cmd ? args || cht.q || '' : args || cht.q || cht.msg || ''
      ).trim();
      let lower = inputVal.toLowerCase();
      let isDone = [
        'y',
        'ya',
        'done',
        'lanjut',
        'gas',
        'ok',
        'mulai',
        'render',
      ].includes(lower);
      let isAdd =
        ['add', 'tambah', '+'].includes(lower) ||
        lower.startsWith('add ') ||
        lower.startsWith('tambah ');
      let isCancel = ['cancel', 'batal', 'reset', 'clear', 'stop'].includes(
        lower
      );
      let isStatus =
        ['status', 'cek'].includes(lower) || (lower === 'info' && db);
      let isSearch =
        lower.startsWith('search ') ||
        lower.startsWith('cari ') ||
        lower.startsWith('find ');
      let isInfo =
        lower.startsWith('info ') ||
        lower.startsWith('preview ') ||
        lower.startsWith('detail ');
      let isTemplateList =
        lower === 'template' ||
        lower === 'templates' ||
        lower === 'list' ||
        lower.startsWith('template ') ||
        lower.startsWith('templates ') ||
        lower.startsWith('list ') ||
        lower.startsWith('page ') ||
        isSearch ||
        isInfo;

      const img =
        is.quoted?.image ||
        is.image ||
        /image/i.test(cht.mime || cht.mimetype || '') ||
        /image/i.test(cht.quoted?.mimetype || '');
      let imageBuffer = null;
      if (media && Buffer.isBuffer(media)) {
        imageBuffer = media;
      } else if (img) {
        try {
          imageBuffer = await (is.image ||
          /image/i.test(cht.mime || cht.mimetype || '')
            ? cht.download()
            : is.quoted?.image || /image/i.test(cht.quoted?.mimetype || '')
              ? cht.quoted.download
                ? cht.quoted.download()
                : cht.download
                  ? cht.download()
                  : null
              : null);
        } catch (e) {}
      }

      if (isCancel) {
        if (db) {
          await clearSession();
          return cht.reply(
            '🗑️ Sesi pembuatan video CapCut berhasil dibatalkan.'
          );
        }
        return cht.reply(
          '⚠️ Tidak ada sesi CapCut aktif yang sedang berjalan.'
        );
      }

      if (isTemplateList) {
        let waitMsg = await cht.reply(
          `${Data.spinner[0]} Memuat template CapCut...`
        );
        let waitKey = waitMsg?.key || waitMsg;
        try {
          let subArg = lower
            .replace(/^(template|templates|list)\s*/, '')
            .trim();
          let isForceRefresh =
            subArg === 'refresh' || lower.includes('refresh');
          let templates = await getCapcutTemplates(isForceRefresh);

          if (!templates || templates.length === 0) {
            return cht.edit(
              `⚠️ *Belum ada template CapCut yang tersimpan di database.*\n\n` +
                `> Gunakan template CapCut langsung dengan perintah:\n` +
                `• *.cc <url/id_template>*\n` +
                `> Contoh: .cc https://www.capcut.com/tv2/ZSqTkutQF/`,
              waitKey
            );
          }

          if (
            isInfo ||
            subArg.startsWith('info ') ||
            subArg.startsWith('detail ') ||
            subArg.startsWith('preview ')
          ) {
            let infoTarget = (
              isInfo
                ? lower.replace(/^(info|preview|detail)\s*/, '')
                : subArg.replace(/^(info|preview|detail)\s*/, '')
            ).trim();
            let selected = null;
            let selNum = 0;
            if (/^\d+$/.test(infoTarget)) {
              let idx = parseInt(infoTarget, 10);
              if (idx >= 1 && idx <= templates.length) {
                selected = templates[idx - 1];
                selNum = idx;
              } else {
                selected = templates.find((t) => t.id === infoTarget);
                selNum = templates.findIndex((t) => t.id === infoTarget) + 1;
              }
            } else {
              selected = templates.find(
                (t) =>
                  t.id === infoTarget ||
                  (t.title && t.title.toLowerCase().includes(infoTarget))
              );
              selNum = templates.findIndex((t) => t === selected) + 1;
            }

            if (!selected) {
              return cht.edit(
                `❌ Template tidak ditemukan untuk info/detail: *${infoTarget}*`,
                waitKey
              );
            }

            let detailTxt =
              `🎬 *DETAIL TEMPLATE CAPCUT*\n\n` +
              `• *Judul:* ${selected.title}\n` +
              `• *ID:* \`${selected.id}\`\n` +
              `• *Pembuat:* ${selected.author || '-'}\n` +
              `• *Slot Klip:* ${selected.slots || 1} Potongan\n` +
              `• *Durasi:* ${selected.duration || '-'} (${selected.ratio || '9:16'})\n` +
              `• *Resolusi:* ${selected.dimensions || '-'}\n` +
              (selected.video ? `• *Link Preview:* ${selected.video}\n` : '') +
              `• *Link CapCut:* ${selected.url || 'https://www.capcut.com/template-detail/' + selected.id}\n\n` +
              `> 💡 *Ketik .cc ${selNum || selected.id} untuk langsung membuat video dengan template ini!*`;

            if (selected.cover) {
              try {
                await Exp.sendMessage(
                  cht.id,
                  {
                    image: { url: selected.cover },
                    caption: detailTxt.trim(),
                  },
                  { quoted: cht }
                );
                return cht.edit('✅ Detail template berhasil dimuat!', waitKey);
              } catch (_) {}
            }
            return cht.edit(detailTxt, waitKey);
          }

          let isExplicitSearch =
            isSearch ||
            subArg.startsWith('search ') ||
            subArg.startsWith('cari ') ||
            subArg.startsWith('find ');
          let isKeywordSearch =
            subArg && !isExplicitSearch && !/^(page\s*|\d+$)/i.test(subArg);

          if (isExplicitSearch || isKeywordSearch) {
            let q = (
              isExplicitSearch
                ? isSearch
                  ? lower.replace(/^(search|cari|find)\s*/, '')
                  : subArg.replace(/^(search|cari|find)\s*/, '')
                : subArg
            ).trim();

            let titles = templates.map((t) => t.title || '');
            let searchRes = [];
            if (typeof func.searchSimilarStrings === 'function') {
              searchRes = await func.searchSimilarStrings(
                q.toLowerCase(),
                titles,
                0.1
              );
            }
            let matchedIndices = new Set((searchRes || []).map((r) => r.index));
            templates.forEach((t, idx) => {
              if (!matchedIndices.has(idx)) {
                let titleMatch =
                  t.title && t.title.toLowerCase().includes(q.toLowerCase());
                let descMatch =
                  t.desc && t.desc.toLowerCase().includes(q.toLowerCase());
                let idMatch = t.id && t.id.includes(q);
                if (titleMatch || descMatch || idMatch) {
                  matchedIndices.add(idx);
                  searchRes.push({
                    item: t.title,
                    similarity: 0.1,
                    index: idx,
                  });
                }
              }
            });

            if (!searchRes || searchRes.length === 0) {
              return cht.edit(
                `❌ Tidak ditemukan template yang cocok dengan kata kunci: *${q}*`,
                waitKey
              );
            }

            let searchItems = searchRes
              .map(({ index }) => {
                let t = templates[index];
                let num = index + 1;
                return (
                  `• *${num}. ${t.title}*\n` +
                  `> ${t.slots || 1} Klip • ${t.ratio || '9:16'} • Ketik: *.cc ${num}*`
                );
              })
              .join('\n\n');

            let searchTxt =
              `🔍 *HASIL PENCARIAN TEMPLATE: "${q}"*\n` +
              `Ditemukan: *${searchRes.length}* Template\n\n` +
              searchItems +
              '\n\n' +
              `> 💡 *Ketik .cc <nomor> untuk memakai, atau .cc info <nomor> untuk detail!*`;

            return cht.edit(searchTxt, waitKey);
          }

          let pageStr = subArg.replace(/^(page|hal|p)\s*/i, '').trim();
          let page = /^\d+$/.test(pageStr) ? parseInt(pageStr, 10) : 1;
          if (page < 1) page = 1;
          const perPage = 10;
          const total = templates.length;
          const totalPages = Math.ceil(total / perPage) || 1;

          if (page > totalPages) {
            return cht.edit(
              `⚠️ *Halaman ${page} tidak ditemukan.*\n\n` +
                `> Total halaman tersedia: 1 - ${totalPages}`,
              waitKey
            );
          }

          const startIdx = (page - 1) * perPage;
          const paged = templates.slice(startIdx, startIdx + perPage);

          let itemsTxt = paged
            .map((t, idx) => {
              let num = startIdx + idx + 1;
              return (
                `• *${num}. ${t.title}*\n` +
                `> ${t.slots || 1} Klip • ${t.ratio || '9:16'} • Ketik: *.cc ${num}*`
              );
            })
            .join('\n\n');

          let listTxt =
            `🎬 *DAFTAR TEMPLATE CAPCUT*\n` +
            `📄 Halaman: *${page} / ${totalPages}* • Total: *${total}* Template\n\n` +
            itemsTxt +
            '\n\n' +
            `> 💡 *Navigasi & Perintah:*\n` +
            (totalPages > 1
              ? `> • Halaman: *.cc template <nomor_halaman>*\n`
              : '') +
            `> • Cari: *.cc search <kata kunci>*\n` +
            `> • Pakai: *.cc <nomor>* (contoh: .cc 1)\n` +
            `> • Detail: *.cc info <nomor>*`;

          return cht.edit(listTxt, waitKey);
        } catch (e) {
          return cht.edit(
            '❌ Gagal mengambil daftar template: ' + e.message,
            waitKey
          );
        }
      }

      if (isStatus && db) {
        const count = db.images?.length || 0;
        const total = db.slots || 1;
        return cht.reply(
          `📊 *STATUS SESI CAPCUT*\n\n` +
            `• *Template:* ${db.templateTitle || db.templateId}\n` +
            `• *Slot Diperlukan:* ${total} Klip\n` +
            `• *Foto Terkumpul:* ${count} Foto\n\n` +
            `> 💡 *Kirim foto berikutnya, reply foto dengan .cc add, atau ketik "y" untuk mulai render!*`
        );
      }

      if (isAdd) {
        if (!db) {
          return cht.reply(
            `❌ Belum ada sesi template CapCut aktif.\n\n` +
              `> Silakan pilih template terlebih dahulu dengan perintah:\n` +
              `• *.cc <url/id_template>*\n` +
              `> Kirim URL atau ID template CapCut untuk memulai`
          );
        }
        if (!imageBuffer) {
          return cht.reply(
            `📸 *Tambahkan Foto ke Template*\n\n` +
              `• *Template Aktif:* ${db.templateTitle || db.templateId}\n` +
              `• *Slot Terkumpul:* ${db.images?.length || 0}/${db.slots || 1} Foto\n\n` +
              `> 💡 *Balas (reply) foto di chat dengan .cc add, atau kirim foto dengan caption .cc add!*`
          );
        }
      }

      if (isDone && db) {
        return await runUserLocked(async () => {
          let freshDb =
            func.archiveMemories.getItem(usr, key) ||
            func.archiveMemories.getItem(cht.sender, key) ||
            db;
          if (!freshDb.images || freshDb.images.length === 0) {
            let { key: k } = await cht.reply(
              '❌ Kamu belum mengirimkan foto sama sekali. Silakan kirim minimal 1 foto terlebih dahulu!'
            );
            freshDb.messages_id.push(k.id);
            await save(freshDb);
            return;
          }
          let imgs = [...freshDb.images];
          const totalNeeded = freshDb.slots || 1;
          if (imgs.length < totalNeeded && imgs.length > 0) {
            const orig = [...imgs];
            while (imgs.length < totalNeeded) {
              imgs.push(orig[imgs.length % orig.length]);
            }
          }
          return await startRender(freshDb.templateId, imgs);
        });
      }

      if (imageBuffer && db) {
        return await runUserLocked(async () => {
          let freshDb =
            func.archiveMemories.getItem(usr, key) ||
            func.archiveMemories.getItem(cht.sender, key) ||
            db;
          freshDb.images ??= [];
          freshDb.images.push(imageBuffer.toString('base64'));
          const count = freshDb.images.length;
          const total = freshDb.slots || 1;
          await save(freshDb);

          if (count >= total) {
            return await startRender(freshDb.templateId, freshDb.images);
          }

          let confirmTxt =
            `📸 *Foto Ditambahkan!* (${count}/${total})\n\n` +
            `• *Template:* ${freshDb.templateTitle || freshDb.templateId}\n` +
            `• *Foto Terkumpul:* ${count} Foto\n` +
            `• *Pilihan:*\n` +
            `  - Kirim foto berikutnya atau reply foto lama dengan *.cc add*.\n` +
            `  - Balas *\`y\`* / *\`done\`* jika sudah cukup (${count} foto ini akan di-loop otomatis ke ${total} slot).\n\n` +
            `> 💡 *Balas pesan ini dengan foto berikutnya, reply foto dengan .cc add, atau ketik "y" untuk mulai render!*`;

          let sentConfirm = await Exp.sendMessage(
            cht.id,
            { text: confirmTxt },
            { quoted: cht }
          );

          if (sentConfirm?.key?.id) {
            freshDb.messages_id.push(sentConfirm.key.id);
            await save(freshDb);
          }
        });
      }

      let template = inputVal;
      if (
        lower.startsWith('use ') ||
        lower.startsWith('pakai ') ||
        lower.startsWith('pilih ')
      ) {
        template = lower.replace(/^(use|pakai|pilih)\s*/, '').trim();
      }

      if (!template || isDone || isAdd) {
        if (db && !inputVal) {
          const count = db.images?.length || 0;
          const total = db.slots || 1;
          return cht.reply(
            `📊 *STATUS SESI CAPCUT AKTIF*\n\n` +
              `• *Template:* ${db.templateTitle || db.templateId}\n` +
              `• *Slot Diperlukan:* ${total} Klip\n` +
              `• *Foto Terkumpul:* ${count} Foto\n\n` +
              `> 💡 *Balas pesan ini dengan foto berikutnya, reply foto dengan .cc add, ketik "y" untuk mulai render, atau ketik .cc cancel untuk membatalkan!*`
          );
        }
        return cht.reply(
          `🎬 *CAPCUT VIDEO GENERATOR*\n\n` +
            `• *.cc <nomor/url/id>*\n` +
            `> Pakai template (contoh: .cc 1 atau .cc <url_template>)\n\n` +
            `• *.cc template [halaman]*\n` +
            `> Lihat daftar template (contoh: .cc template atau .cc template 2)\n\n` +
            `• *.cc search <kata kunci>*\n` +
            `> Cari template tersimpan berdasarkan judul\n\n` +
            `• *.cc info <nomor/id>*\n` +
            `> Lihat detail lengkap & preview video template\n\n` +
            `• *.cc add*\n` +
            `> Tambahkan foto ke sesi aktif (reply foto dengan caption .cc add)\n\n` +
            `• *.cc status*\n` +
            `> Cek progres foto yang sudah terkumpul\n\n` +
            `• *.cc cancel*\n` +
            `> Batalkan sesi pembuatan video yang sedang aktif`
        );
      }

      if (/^\d{1,4}$/.test(template)) {
        try {
          let templates = await getCapcutTemplates();
          let idx = parseInt(template, 10);
          if (idx >= 1 && idx <= templates.length) {
            template = templates[idx - 1].id;
          } else {
            return cht.reply(
              `❌ Template nomor *${idx}* tidak ditemukan. Ketik *.cc template* untuk melihat daftar template.`
            );
          }
        } catch (_) {}
      }

      let isUrlOrId = /https?:\/\//i.test(template) || /^\d+$/.test(template);
      if (!isUrlOrId) {
        return cht.reply(
          `⚠️ *Format input template tidak valid!*\n\n` +
            `Kirimkan nomor template, link CapCut, atau ID numerik.\n\n` +
            `• *Contoh nomor:* .cc 1\n` +
            `• *Contoh link:* .cc https://www.capcut.com/tv2/ZSqTkutQF/\n` +
            `• *Lihat daftar template:* .cc template`
        );
      }

      if (!imageBuffer) {
        let waitMsg = await cht.reply(
          `${Data.spinner[0]} Mengambil detail template CapCut...`
        );
        let waitKey = waitMsg?.key || waitMsg;

        try {
          let infoRes = await fetch(
            `${api.xterm.url}/api/tools/capcut?key=${api.xterm.key}&template=${encodeURIComponent(template)}&action=info`
          ).then((r) => r.json());

          if (!infoRes || !infoRes.status) {
            return cht.edit(
              infoRes?.msg || '❌ Gagal mengambil detail template CapCut',
              waitKey
            );
          }

          let detail = infoRes;
          const slotsCount = Number(detail.slots) || 1;

          let newDb = {
            templateId: detail.id || template,
            templateTitle: detail.title,
            slots: slotsCount,
            duration: detail.duration || '-',
            images: [],
            last: Date.now(),
            messages_id: [],
          };

          let ccWarn = '';
          if (detail.renderable === false) {
            ccWarn =
              `\n⚠️ *TEMPLATE TIDAK BISA DIGUNAKAN*\n` +
              (detail.renderableReasons || [])
                .map((r) => `> ${r}`)
                .join('\n') +
              `\n> Template tetap bisa dilihat, tetapi belum bisa dirender otomatis.\n\n`;
          }

          let caption =
            `🎬 *CAPCUT TEMPLATE DETAIL*\n\n` +
            `• *Judul:* ${detail.title || '-'}\n` +
            `• *Pembuat:* ${detail.author || '-'}\n` +
            `• *ID Template:* ${detail.id || template}\n` +
            `• *Slot Klip / Beat:* ${slotsCount} Potongan (Cukup 1 foto, otomatis di-loop)\n` +
            `• *Durasi:* ${detail.duration || '-'}\n` +
            `• *Digunakan:* ${detail.uses || '-'}\n` +
            `• *Likes:* ${detail.likes || '-'}\n` +
            `• *Resolusi:* ${detail.dimensions || '720x1280'}\n` +
            (detail.url
              ? `• *Link Template:* ${detail.url}\n`
              : `• *Link Template:* https://www.capcut.com/template-detail/${detail.id || template}\n`) +
            (detail.video ? `• *Link Preview:* ${detail.video}\n\n` : '\n') +
            ccWarn +
            (detail.renderable === false
              ? `> Template ini tidak bisa dipakai. Silakan gunakan template CapCut lain.`
              : `> 💡 *Balas pesan ini dengan foto, reply foto di chat dengan .cc add, atau ketik "y" jika sudah cukup!*`);

          let sentMsg;
          if (detail.cover) {
            sentMsg = await Exp.sendMessage(
              cht.id,
              {
                image: { url: detail.cover },
                caption,
              },
              { quoted: cht }
            );
          } else {
            sentMsg = await Exp.sendMessage(
              cht.id,
              {
                text: caption,
              },
              { quoted: cht }
            );
          }

          if (sentMsg?.key?.id) {
            newDb.messages_id.push(sentMsg.key.id);
            await save(newDb);
            func.handleSessionExpiry({ usr, cht, session: cht.cmd, time, key });
          }
        } catch (err) {
          return cht.edit(
            `❌ Error mengambil info template: ${err.message}`,
            waitKey
          );
        }
        return;
      }

      return await startRender(template, [imageBuffer.toString('base64')]);

      async function startRender(targetTemplate, imagesList) {
        await clearSession();

        if (_continue) {
          let ok = await _continue(100);
          if (!ok) return;
        }

        let waitMsg = await cht.reply(
          `${Data.spinner[0]} Menghubungkan ke CapCut Server...`
        );
        let waitKey = waitMsg?.key || waitMsg;

        const preparedImages = [];
        for (const item of imagesList) {
          const compressed = await compressCapcutPhoto(item);
          preparedImages.push(
            compressed
              ? `data:image/jpeg;base64,${compressed.toString('base64')}`
              : typeof item === 'string' && item.startsWith('data:')
                ? item
                : `data:image/jpeg;base64,${item}`
          );
        }

        const payload = {
          template: targetTemplate,
          images: preparedImages,
        };

        let response;
        try {
          response = await axios.post(
            `${api.xterm.url}/api/tools/capcut?key=${api.xterm.key}`,
            payload,
            {
              headers: {
                'Content-Type': 'application/json',
              },
              responseType: 'stream',
              timeout: 600000,
            }
          );
        } catch (err) {
          let errMsg = err.response?.data?.msg || err.message;
          if (err.response?.status === 413) {
            errMsg =
              'Ukuran foto terlalu besar untuk dikirim ke server. Silakan kirim ulang foto dengan resolusi lebih kecil.';
          } else if (err.response?.status === 524) {
            errMsg =
              'Koneksi server CapCut timeout (524). Silakan coba kembali beberapa saat lagi.';
          } else if (
            err.code === 'ECONNABORTED' ||
            err.message?.includes('timeout')
          ) {
            errMsg =
              'Koneksi ke server CapCut terputus karena batas waktu tercapai.';
          }
          try {
            await cht.edit(
              `❌ Gagal terhubung ke CapCut: ${errMsg}`,
              waitKey,
              true
            );
          } catch (e) {
            try {
              await cht.reply(`❌ Gagal terhubung ke CapCut: ${errMsg}`);
            } catch (_) {}
          }
          return;
        }

        let i = 0;
        let streamDone = false;
        let lastEditTime = 0;
        response.data.on('data', async (chunk) => {
          if (streamDone) return;
          try {
            const lines = chunk.toString().split('\n');
            for (const line of lines) {
              const eventData = line.match(/^data:\s*(.+)/);
              if (eventData && eventData[1]) {
                let data;
                try {
                  data = JSON.parse(eventData[1]);
                } catch (e) {
                  continue;
                }
                if (i === Data.spinner.length) i = 0;
                switch (data.status) {
                  case 'preparing':
                  case 'uploading':
                  case 'rendering':
                  case 'processing':
                  case 'queueing':
                  case 'generating':
                    const now = Date.now();
                    if (now - lastEditTime >= 3500) {
                      lastEditTime = now;
                      try {
                        let barText = data.progress
                          ? `\n> \`[${func.progressBar(data.progress)}] ${data.progress}%\``
                          : '';
                        await cht.edit(
                          `${Data.spinner[i++]} ${data.msg || 'Processing....'}${barText}`,
                          waitKey,
                          true
                        );
                      } catch (e) {}
                    }
                    break;
                  case 'failed':
                    streamDone = true;
                    try {
                      await cht.edit(
                        data.msg || 'Gagal memproses template CapCut',
                        waitKey,
                        true
                      );
                    } catch (e) {
                      try {
                        await cht.reply(
                          data.msg || 'Gagal memproses template CapCut'
                        );
                      } catch (_) {}
                    }
                    response.data.destroy();
                    break;
                  case 'completed':
                  case 'success':
                    let videoUrl =
                      data.video?.url ||
                      data.tmpfiles?.downloadUrl ||
                      data.result;
                    if (!videoUrl) {
                      break;
                    }
                    streamDone = true;
                    let caption =
                      `*CapCut Video Generator Sukses!*\n` +
                      (data.templateId
                        ? `• Template ID: *${data.templateId}*\n`
                        : '') +
                      (data.duration ? `• Durasi: *${data.duration}s*\n` : '') +
                      (data.video?.cdnUrl
                        ? `• Video CDN: ${data.video.cdnUrl}\n`
                        : '') +
                      (data.tmpfiles?.downloadUrl
                        ? `• Download Link: ${data.tmpfiles.downloadUrl}`
                        : '');
                    let fileSize = 0;
                    try {
                      let headRes = await axios.head(videoUrl, {
                        timeout: 10000,
                      });
                      fileSize = parseInt(
                        headRes.headers['content-length'] || '0'
                      );
                    } catch (e) {
                      if (
                        data.tmpfiles?.downloadUrl &&
                        videoUrl !== data.tmpfiles.downloadUrl
                      ) {
                        videoUrl = data.tmpfiles.downloadUrl;
                        try {
                          let headRes = await axios.head(videoUrl, {
                            timeout: 10000,
                          });
                          fileSize = parseInt(
                            headRes.headers['content-length'] || '0'
                          );
                        } catch (_) {}
                      }
                    }
                    if (fileSize > 80 * 1024 * 1024) {
                      await Exp.sendMessage(
                        cht.id,
                        {
                          document: { url: videoUrl },
                          mimetype: 'video/mp4',
                          fileName: `capcut_${Date.now()}.mp4`,
                          caption: caption.trim(),
                        },
                        { quoted: cht }
                      );
                    } else {
                      await Exp.sendMessage(
                        cht.id,
                        {
                          video: { url: videoUrl },
                          mimetype: 'video/mp4',
                          caption: caption.trim(),
                        },
                        { quoted: cht }
                      );
                    }
                    try {
                      await Exp.sendMessage(cht.id, { delete: waitKey });
                    } catch (_) {}
                    response.data.destroy();
                    break;
                }
              }
            }
          } catch (err) {
            console.error(err);
          }
        });

        response.data.on('error', async (err) => {
          if (streamDone) return;
          streamDone = true;
          try {
            await cht.edit(
              '❌ Error stream CapCut: ' + err.message,
              waitKey,
              true
            );
          } catch (e) {}
        });
      }
    }
  );

  ev.on(
    {
      cmd: ['addtemplate', 'addcc', 'tambahtemplate'],
      listmenu: ['addtemplate <url/id>'],
      tag: 'owner',
      energy: 10,
      isOwner: true,
    },
    async ({ args }) => {
      let target = (args || cht.q || '').trim();
      if (!target) {
        return cht.reply(
          `• *.addtemplate <url/id_template>*\n> Simpan template CapCut pilihan ke database API\n\n` +
            `• *Contoh:*\n> .addtemplate https://www.capcut.com/tv2/ZSqTkutQF/\n> .addtemplate 7552329138728717629`
        );
      }

      let waitMsg = await cht.reply(
        `${Data.spinner[0]} Mengambil detail & menyimpan template ke database...`
      );
      let waitKey = waitMsg?.key || waitMsg;

      try {
        let res = await fetch(
          `${api.xterm.url}/api/tools/capcut?action=add-template&key=${api.xterm.key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ template: target }),
          }
        ).then((r) => r.json());

        if (!res || !res.status || !res.data) {
          return cht.edit(
            res?.msg || '❌ Gagal menyimpan template CapCut',
            waitKey
          );
        }

        global._capcutTemplatesCache = null;
        let d = res.data;
        let caption =
          `✅ *TEMPLATE CAPCUT BERHASIL DISIMPAN!*\n\n` +
          `• *Judul:* ${d.title}\n` +
          `• *ID Template:* \`${d.id}\`\n` +
          `• *Pembuat:* ${d.author}\n` +
          `• *Slot Klip / Beat:* ${d.slots} Potongan\n` +
          `• *Durasi:* ${d.duration} (${d.ratio})\n` +
          `• *Resolusi:* ${d.dimensions || '-'}\n` +
          (d.video ? `• *Link Preview:* ${d.video}\n` : '') +
          `• *Link Asli:* ${d.url}\n\n` +
          `> 💡 *Template ini sekarang tersimpan dan bisa dicek via .cc template atau langsung dipakai via .cc ${d.id}*`;

        if (d.cover) {
          try {
            await Exp.sendMessage(
              cht.id,
              {
                image: { url: d.cover },
                caption: caption.trim(),
              },
              { quoted: cht }
            );
            return cht.edit(
              '✅ Template berhasil ditambahkan ke database!',
              waitKey
            );
          } catch (e) {}
        }

        return cht.edit(caption, waitKey);
      } catch (err) {
        return cht.edit(
          '❌ Gagal menghubungi server API: ' + err.message,
          waitKey
        );
      }
    }
  );

  ev.on(
    {
      cmd: ['deltemplate', 'delcc', 'hapustemplate'],
      listmenu: ['deltemplate <id>'],
      tag: 'owner',
      energy: 10,
      isOwner: true,
    },
    async ({ args }) => {
      let target = (args || cht.q || '').trim();
      if (!target) {
        return cht.reply(
          `• *.deltemplate <id_template>*\n> Hapus template CapCut dari database API\n\n` +
            `• *Contoh:*\n> .deltemplate 7552329138728717629`
        );
      }

      let waitMsg = await cht.reply(
        `${Data.spinner[0]} Menghapus template dari database...`
      );
      let waitKey = waitMsg?.key || waitMsg;

      try {
        let res = await fetch(
          `${api.xterm.url}/api/tools/capcut?action=del-template&key=${api.xterm.key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: target }),
          }
        ).then((r) => r.json());

        if (!res || !res.status) {
          return cht.edit(
            res?.msg || '❌ Gagal menghapus template CapCut',
            waitKey
          );
        }

        global._capcutTemplatesCache = null;
        return cht.edit(
          `🗑️ *Template CapCut berhasil dihapus!*\n\n• *ID:* \`${res.id || target}\``,
          waitKey
        );
      } catch (err) {
        return cht.edit(
          '❌ Gagal menghubungi server API: ' + err.message,
          waitKey
        );
      }
    }
  );
}

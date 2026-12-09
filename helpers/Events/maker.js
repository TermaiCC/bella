/*!-======[ Module Imports ]======-!*/
const fs = 'fs'.import();
const crypto = await 'crypto'.import();
const { proto } = 'baileys'.import();
/*!-======[ Function Import ]======-!*/

let exif = await (fol[0] + 'exif.js').r();
const { TermaiCdn } = await (fol[0] + 'cdn.termai.js').r();
const { convertToOpus } = await (fol[0] + 'ffmpeg.js').r();

/*!-======[ Default Export Function ]======-!*/
export default async function on({ cht, Exp, store, ev, is }) {
  const { id } = cht;
  const { func } = Exp;
  ev.on(
    {
      cmd: ['s', 'sticker', 'setiker', 'stiker'],
      listmenu: ['sticker'],
      tag: 'maker',
      energy: 5,
      media: {
        type: ['image', 'video'],
        etc: {
          seconds: 10,
        },
        save: false,
      },
    },
    async ({ media }) => {
      let type = ev.getMediaType();
      if (type?.type == 'video') return ev.emit('saudio');
      let res = await exif[type == 'image' ? 'writeExifImg' : 'writeExifVid'](
        media,
        {
          packname: 'My sticker',
          author: 'Ⓒ' + cht.pushName,
        }
      );
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
        },
        {
          quoted: cht.reaction || cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: [
        'swm',
        'stickerwm',
        'setikerwm',
        'stikerwm',
        'colongstiker',
        'colongstc',
        'colongsticker',
      ],
      listmenu: ['stickerwm', 'swm'],
      tag: 'maker',
      energy: 15,
      media: {
        type: ['image', 'video', 'sticker'],
        etc: {
          seconds: 10,
        },
        save: false,
      },
      args: 'Sertakan teks sebagai wm pada sticker!',
    },
    async ({ media, args: packname }) => {
      let type = ev.getMediaType();
      let res = await exif[
        type == 'image' || !is.quoted?.sticker?.isAnimated
          ? 'writeExifImg'
          : 'writeExifVid'
      ](
        media,
        {
          packname,
          author: 'Ⓒ' + cht.pushName,
        },
        is.quoted?.sticker
      );
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: ['smeme', 'stickermeme', 'stikermeme'],
      listmenu: ['smeme'],
      tag: 'maker',
      args: `Example: ${cht.msg} teks1|teks2`,
      energy: 7,
      media: {
        type: ['image', 'sticker'],
        save: false,
      },
    },
    async ({ media }) => {
      let tmp = await TermaiCdn(media);
      let [txt1, txt2] = cht.q.split('|');
      let ats = (txt2 ? txt1 : '_')
        .replace(/ /g, '_')
        .replace(/\?/g, '~q')
        .replace(/&/g, '~a');
      let bwh = (txt2 ? txt2 : txt1)
        .replace(/ /g, '_')
        .replace(/\?/g, '~q')
        .replace(/&/g, '~a');

      let rurl = `https://api.memegen.link/images/custom/${ats}/${bwh}.png?background=${tmp}`;
      let buff = await func.getBuffer(rurl);

      let res = await exif['writeExifImg'](buff, {
        packname: 'My sticker',
        author: 'Ⓒ' + cht.pushName,
      });
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: ['qc', 'quoted'],
      listmenu: ['qc'],
      tag: 'maker',
      energy: 7,
    },
    async ({ args }) => {
      const colors = {
        pink: '#f68ac9',
        blue: '#6cace4',
        red: '#f44336',
        green: '#4caf50',
        yellow: '#ffeb3b',
        purple: '#9c27b0',
        darkblue: '#0d47a1',
        lightblue: '#03a9f4',
        grey: '#9e9e9e',
        orange: '#ff9800',
        black: '#000000',
        white: '#ffffff',
        teal: '#008080',
        lightred: '#FFC0CB',
        brown: '#A52A2A',
        salmon: '#FFA07A',
        magenta: '#FF00FF',
        tan: '#D2B48C',
        wheat: '#F5DEB3',
        deeppink: '#FF1493',
        fire: '#B22222',
        skyblue: '#00BFFF',
        brightorange: '#FF7F50',
        lightskyblue: '#1E90FF',
        hotpink: '#FF69B4',
        skybluegreen: '#87CEEB',
        seagreen: '#20B2AA',
        darkred: '#8B0000',
        redorange: '#FF4500',
        cyan: '#48D1CC',
        darkpurple: '#BA55D3',
        mossgreen: '#00FF7F',
        darkgreen: '#008000',
        midnightblue: '#191970',
        darkorange: '#FF8C00',
        blackishpurple: '#9400D3',
        fuchsia: '#FF00FF',
        darkmagenta: '#8B008B',
        darkgrey: '#2F4F4F',
        peachpuff: '#FFDAB9',
        darkcrimson: '#DC143C',
        goldenrod: '#DAA520',
        gold: '#FFD700',
        silver: '#C0C0C0',
      };
      if (!args && !cht.quoted)
        return cht.reply(
          `Example: ${cht.prefix + cht.cmd} pink hello\n\nColor list:\n- ${Object.keys(colors).join('\n- ')}`
        );

      let color, messageText;
      if (args) {
        let [first, ...rest] = args.split(' ');
        if (colors[first]) {
          color = first;
          messageText = rest.join(' ');
        } else {
          color = 'white';
          messageText = args;
        }
      }

      if (!messageText && cht.quoted) {
        messageText = cht.quoted.text;
      }

      if (!messageText) {
        return cht.reply(
          'Silakan masukkan teks atau reply pesan yang ingin dijadikan quote!'
        );
      }

      let avatar;
      try {
        avatar = await Exp.profilePictureUrl(
          cht.quoted?.sender || cht.sender,
          'image'
        );
      } catch {
        avatar = 'https://telegra.ph/file/c3f3d2c2548cbefef1604.jpg';
      }

      const json = {
        type: 'quote',
        format: 'png',
        backgroundColor: colors[color] || '#ffffff',
        width: 700,
        height: 580,
        scale: 2,
        messages: [
          {
            entities: [],
            avatar: true,
            from: {
              id: 1,
              name: cht.quoted ? func.getName(cht.quoted.sender) : cht.pushName,
              photo: {
                url: avatar,
              },
            },
            text: messageText,
            'm.replyMessage': {},
          },
        ],
      };

      'axios'
        .import()
        .post(`${api.xterm.url}/api/maker/qc?key=${api.xterm.key}`, json, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        .then(async (res) => {
          const buff = Buffer.from(res.data.result.image, 'base64');
          let ress = await exif['writeExifImg'](buff, {
            packname: 'My sticker',
            author: 'Ⓒ' + cht.pushName,
          });
          Exp.sendMessage(
            id,
            {
              sticker: {
                url: ress,
              },
            },
            {
              quoted: cht,
            }
          );
        });
    }
  );

  ev.on(
    {
      cmd: ['brat', 'brathd', 'bart', 'bratgenerator'],
      listmenu: ['brat', 'brathd'],
      tag: 'maker',
      energy: 5,
      args: `Example: ${cht.msg} halo --emoji=whatsapp or ios`,
    },
    async ({ args }) => {
      let hd = cht.cmd.includes('hd');
      let text = args.split('--')?.[0]?.trim();
      let emoji = args.split('--emoji=')?.[1]?.split('--')?.[0] || 'ios';
      let brat = [`https://brat.termai.cc/?emojiType=${emoji}&hd=${hd}&text=`];
      let token = String(Date.now())
        .to('base64')
        .to('charCode')
        .to('base64')
        .to('utf16le');
      let buff = await func.getBuffer(
        brat.getRandom() + encodeURIComponent(text) + '&token=' + token
      );
      let res = await exif['writeExifImg'](buff, {
        packname: 'My brat sticker',
        author: 'Ⓒ' + cht.pushName,
      });
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
          ai: true,
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: ['iqc', 'iqc-wa'],
      listmenu: ['iqc', 'iqc-wa'],
      tag: 'maker',
      energy: 5,
      args: `Example: ${cht.msg} halo --timestamp=19:00`,
    },
    async ({ args }) => {
      let text = args.split('--')?.[0]?.trim();
      let emoji = cht.cmd.includes('wa') ? 'whatsapp' : 'ios';
      let timestamp = args.split('--timestamp=')?.[1]?.split('--')?.[0];
      const formatter = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      const parts = formatter.formatToParts(new Date());
      let h = parts.find((p) => p.type === 'hour').value;
      let min = parts.find((p) => p.type === 'minute').value;
      let t = timestamp || `${h}:${min}`;
      Exp.sendMessage(
        id,
        {
          image: {
            url: `${api.xterm.url + '/api/maker/iqc?text=' + encodeURIComponent(text)}&emojiType=${emoji}&timestamp=${t}&key=${api.xterm.key}`,
          },
          ai: true,
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: ['ngl', 'fake-ngl'],
      listmenu: ['ngl'],
      tag: 'maker',
      energy: 5,
      args: `Example: ${cht.msg} halo --emoji=whatsapp or ios --backgroundColor=dark or css color format`,
    },
    async ({ args }) => {
      args = args.replace(/#/g, '%23');
      let text = args.split('--')?.[0]?.trim();
      let emoji = args.split('--emoji=')?.[1]?.split('--')?.[0] || 'ios';
      let backgroundColor =
        args.split('--backgroundColor=')?.[1]?.split('--')?.[0] || 'light';
      const url = `${api.xterm.url}/api/maker/ngl?text=${encodeURIComponent(text)}&emojiType=${emoji}&backgroundColor=${backgroundColor}&key=${api.xterm.key}`;
      console.log(url);
      Exp.sendMessage(
        id,
        {
          image: {
            url,
          },
          ai: true,
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: [
        'bratv',
        'bratvid',
        'bratvidhd',
        'bartvideo',
        'bratvideogenerator',
        'bratvideo',
        'bartv',
        'bartvideogenerator',
      ],
      listmenu: ['bratvid', 'bratvid'],
      tag: 'maker',
      energy: 20,
      args: `Example: ${cht.msg} halo aku bella --emoji=whatsapp or ios`,
    },
    async ({ args }) => {
      let hd = cht.cmd.includes('hd');
      let text = args.split('--')?.[0]?.trim();
      let emoji = args.split('--emoji=')?.[1]?.split('--')?.[0] || 'ios';
      let token = String(Date.now())
        .to('base64')
        .to('charCode')
        .to('base64')
        .to('utf16le');

      let buff = await func.getBuffer(
        `https://brat.termai.cc/animate?text=${encodeURIComponent(text)}&hd=${hd}&token=${token}&emojiType=${emoji}`
      );
      let res = await exif['writeExifVid'](buff, {
        packname: 'My brat sticker',
        author: 'Ⓒ' + cht.pushName,
      });
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
          ai: true,
        },
        {
          quoted: cht,
        }
      );
    }
  );

  ev.on(
    {
      cmd: ['emojimix'],
      listmenu: ['emojimix'],
      tag: 'maker',
      energy: 10,
      args: `Example: ${cht.msg} 😭+😂`,
    },
    async ({ args }) => {
      let [a, b] = args.split('+');
      if (!a || !b) return cht.reply(`Example: .${cht.cmd} 😭+😂`);
      let r = await fetch(
        `https://tenor.googleapis.com/v2/featured?key=AIzaSyC-P6_qz3FzCoXGLk6tgitZo4jEJ5mLzD8&contentfilter=high&media_filter=png_transparent&component=proactive&collection=emoji_kitchen_v5&q=${encodeURIComponent(a)}_${encodeURIComponent(b)}`
      ).then((a) => a.json());
      let { results: res } = r;
      if (res.length < 1) return cht.reply('Unsupported emoji!');
      for (let i of res) {
        let buff = await func.getBuffer(i.url);
        let res = await exif['writeExifImg'](buff, {
          packname: 'My emojimix sticker',
          author: 'Ⓒ' + cht.pushName,
        });
        Exp.sendMessage(
          id,
          {
            sticker: {
              url: res,
            },
            ai: true,
          },
          {
            quoted: cht,
          }
        );
      }
    }
  );

  ev.on(
    {
      cmd: ['pinkgreen'],
      listmenu: ['pinkgreen'],
      tag: 'maker',
      energy: 20,
      media: {
        type: ['image'],
        save: false,
      },
    },
    async ({ media }) => {
      cht.q = `[ "-vf", "format=gray,lutrgb=r='255*pow(val/255,0.6)':g='100+(5*pow(val/255,0.6))':b='180*pow(val/255,0.6)'" ]`;
      ev.emit('ffmpeg');
    }
  );

  ev.on(
    {
      cmd: ['triggered', 'triggered-image', 'triggered-video'],
      listmenu: ['triggered-image', 'triggered-video'],
      tag: 'maker',
      energy: 20,
      media: {
        type: ['image', 'sticker'],
        save: false,
      },
    },
    async ({ media }) => {
      let url = await TermaiCdn(media);
      let type = cht.cmd == 'triggered-image' ? 'image' : 'video';
      let buff = await func.getBuffer(
        `${api.xterm.url}/api/maker/triggered-${type}?url=${url}&key=${api.xterm.key}`
      );
      let res = await exif[type == 'video' ? 'writeExifVid' : 'writeExifImg'](
        buff,
        {
          packname: 'My brat sticker',
          author: 'Ⓒ' + cht.pushName,
        }
      );
      Exp.sendMessage(
        id,
        {
          sticker: {
            url: res,
          },
          ai: true,
        },
        {
          quoted: cht,
        }
      );
    }
  );
  ev.on(
    {
      cmd: ['saudio', 'stickeraudio', 'stikeraudio'],
      listmenu: ['saudio'],
      tag: 'maker',
      energy: 25,
    },
    async ({ media, urls }) => {
      const _key = keys[cht.sender];
      const img = { packname: 'My Sticker', author: '©' + cht.pushName };
      const RAW = Symbol('saudio');
      const varint = (n) => {
        let v = BigInt(n);
        let out = [];
        while (v > 127n) {
          out.push(Number((v & 127n) | 128n));
          v >>= 7n;
        }
        out.push(Number(v));
        return Buffer.from(out);
      };
      const ld = (field, body) =>
        Buffer.concat([
          varint((field << 3) | 2),
          varint(body.length),
          Buffer.isBuffer(body) ? body : Buffer.from(body),
        ]);
      const webpMeta = (b) => {
        let chunk = b.toString('ascii', 12, 16);
        if (chunk === 'VP8X')
          return {
            width: 1 + b.readUIntLE(24, 3),
            height: 1 + b.readUIntLE(27, 3),
            isAnimated: (b[20] & 2) !== 0,
          };
        if (chunk === 'VP8 ')
          return {
            width: b.readUInt16LE(26) & 0x3fff,
            height: b.readUInt16LE(28) & 0x3fff,
            isAnimated: false,
          };
        return {
          width: 1 + (b[21] | ((b[22] & 0x3f) << 8)),
          height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10)),
          isAnimated: false,
        };
      };
      const domainInfo = (key) =>
        ld(74, Buffer.concat([Buffer.from([0x08, 0x01]), ld(2, key)]));

      if (!media) {
        if (urls?.length) {
          await cht.edit(Data.infos.messages.wait, _key);
          let data = (
            await fetch(
              api.xterm.url +
                '/api/downloader/tiktok?url=' +
                urls[0] +
                '&key=' +
                api.xterm.key
            ).then((a) => a.json())
          )?.data;
          if (!data || data.type !== 'video')
            return cht.edit(Data.infos.messages.failed, _key, true);
          media = await func.getBuffer(
            data.media?.[1]?.url || data.media?.[0]?.url
          );
        } else if (is.quoted?.type == 'video') {
          media = await cht.quoted.download();
        } else if (cht.type == 'video') {
          media = await cht.download();
        } else {
          return cht.reply(
            func.tagReplacer(Data.infos.messages.isMedia, {
              type: 'video',
              caption: `${cht.prefix + cht.cmd} https://vt.tiktok.com/xxxx`,
            })
          );
        }
        if (!media) return cht.edit(Data.infos.messages.failed, _key, true);
      }

      await cht.edit(Data.infos.messages.wait, _key);
      let sticker = null;
      for (const opts of [
        { seconds: 20, fps: 10 },
        { seconds: 20, fps: 8 },
        { seconds: 15, fps: 8 },
        { seconds: 12, fps: 6 },
        { seconds: 8, fps: 6 },
        { seconds: 6, fps: 5 },
      ]) {
        let tmp = await exif['writeExifVid'](media, img, false, opts);
        sticker = fs.readFileSync(tmp);
        fs.unlinkSync(tmp);
        if (sticker.length <= 900 * 1024) break;
        sticker = null;
      }
      if (!sticker) {
        let tmp = await exif['writeExifVid'](media, img, false, {
          seconds: 6,
          fps: 5,
          maxSize: 900 * 1024,
        });
        sticker = fs.readFileSync(tmp);
        fs.unlinkSync(tmp);
      }
      let webp = webpMeta(sticker);
      let opus = await convertToOpus(media);
      await cht.edit(Data.infos.messages.sending, _key);
      let [s, a] = await Promise.all([
        func.uploadToServer(sticker, 'sticker'),
        func.uploadToServer(opus, 'audio'),
      ]);

      const audioBytes = Buffer.concat([
        Buffer.from(
          proto.Message.AudioMessage.encode(
            proto.Message.AudioMessage.create({
              url: a.url,
              mimetype: 'audio/ogg; codecs=opus',
              fileSha256: a.fileSha256,
              fileEncSha256: a.fileEncSha256,
              fileLength: a.fileLength,
              mediaKey: a.mediaKey,
              directPath: a.directPath,
              mediaKeyTimestamp: a.mediaKeyTimestamp,
              ptt: true,
            })
          ).finish()
        ),
        ld(17, domainInfo(a.mediaKey)),
      ]);

      const stickerBase = Buffer.concat([
        Buffer.from(
          proto.Message.StickerMessage.encode(
            proto.Message.StickerMessage.create({
              url: s.url,
              fileSha256: s.fileSha256,
              fileEncSha256: s.fileEncSha256,
              mediaKey: s.mediaKey,
              mimetype: 'image/webp',
              height: webp.height,
              width: webp.width,
              directPath: s.directPath,
              fileLength: s.fileLength,
              mediaKeyTimestamp: s.mediaKeyTimestamp,
              isAnimated: webp.isAnimated,
              stickerSentTs: Date.now(),
            })
          ).finish()
        ),
        ld(17, Buffer.concat([domainInfo(s.mediaKey), ld(82, varint(13001))])),
      ]);

      const futureProof = ld(
        1,
        ld(26, Buffer.concat([stickerBase, ld(26, audioBytes)]))
      );

      const payload = proto.Message.create({
        messageContextInfo: {
          messageSecret: crypto.randomBytes(32),
        },
      });
      payload[RAW] = [[134, futureProof]];

      const encode = proto.Message.encode;

      proto.Message.encode = function (msg, w) {
        const out = encode.call(this, msg, w);
        if (msg && msg[RAW]) {
          for (const [field, body] of msg[RAW]) {
            out.uint32((field << 3) | 2).bytes(body);
          }
        }
        return out;
      };

      try {
        await Exp.relayMessage(id, payload, {});
      } finally {
        proto.Message.encode = encode;
      }
    }
  );
}

/*!-======[ Default Export Function ]======-!*/
const { default: gtts } = await (fol[2] + 'gtts.js').r();
const { exec } = 'child'.import();
const fs = 'fs'.import();
const https = 'https'.import();

const leanguages = {
  af: 'Afrikaans',
  sq: 'Albanian',
  ar: 'Arabic',
  hy: 'Armenian',
  ca: 'Catalan',
  zh: 'Chinese',
  'zh-cn': 'Chinese (Mandarin/China)',
  'zh-tw': 'Chinese (Mandarin/Taiwan)',
  'zh-yue': 'Chinese (Cantonese)',
  hr: 'Croatian',
  cs: 'Czech',
  da: 'Danish',
  nl: 'Dutch',
  en: 'English',
  'en-au': 'English (Australia)',
  'en-uk': 'English (United Kingdom)',
  'en-us': 'English (United States)',
  eo: 'Esperanto',
  fi: 'Finnish',
  fr: 'French',
  de: 'German',
  el: 'Greek',
  ht: 'Haitian Creole',
  hi: 'Hindi',
  hu: 'Hungarian',
  is: 'Icelandic',
  id: 'Indonesian',
  it: 'Italian',
  ja: 'Japanese',
  ko: 'Korean',
  la: 'Latin',
  lv: 'Latvian',
  mk: 'Macedonian',
  no: 'Norwegian',
  pl: 'Polish',
  pt: 'Portuguese',
  'pt-br': 'Portuguese (Brazil)',
  ro: 'Romanian',
  ru: 'Russian',
  sr: 'Serbian',
  sk: 'Slovak',
  es: 'Spanish',
  'es-es': 'Spanish (Spain)',
  'es-us': 'Spanish (United States)',
  sw: 'Swahili',
  sv: 'Swedish',
  ta: 'Tamil',
  th: 'Thai',
  tr: 'Turkish',
  vi: 'Vietnamese',
  cy: 'Welsh',
};

export default async function on({ Exp, ev, store, cht, ai, is }) {
  let infos = Data.infos?.tts || {};

  const registerVoiceEvents = (voiceList) => {
    if (!Array.isArray(voiceList)) return;
    for (let v of voiceList) {
      if (!v) continue;
      let cmdName = v.toLowerCase();
      Data.events[cmdName] = {
        cmd: [cmdName],
        listmenu: [v],
        args: infos.voicePrompt || 'Harap sertakan teks untuk diucapkan!',
        tag: 'tts',
        eventFile: 'tts.js',
        resolve: async ({ args, cht: c }) => {
          let activeCht = c || cht;
          let voiceName = Data.voices?.find((a) => a.toLowerCase() == activeCht.cmd.toLowerCase()) || activeCht.cmd;
          activeCht.q = `${voiceName}|${args}`;
          await ev.emit('elevenlabs', { silent: Boolean(activeCht.reaction), cht: activeCht });
        },
      };
    }
  };

  const updateVoiceList = (newList) => {
    if (!Array.isArray(newList) || newList.length === 0) return;
    if (Array.isArray(Data.voices)) {
      for (let old of Data.voices) {
        let oldCmd = old.toLowerCase();
        if (!newList.some((n) => n.toLowerCase() === oldCmd)) {
          delete Data.events[oldCmd];
        }
      }
    }
    Data.voices = newList;
    registerVoiceEvents(newList);
  };

  const syncVoices = async () => {
    return new Promise((resolve) => {
      try {
        let url = `${api.xterm.url}/api/text2speech/elevenlabs?key=${api.xterm.key}&text=1&voice=_get_list_`;
        https.get(url, (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              let json = JSON.parse(data);
              if (json?.list && Array.isArray(json.list) && json.list.length > 0) {
                updateVoiceList(json.list);
                return resolve(json.list);
              }
            } catch (e) {}
            resolve(Data.voices);
          });
        }).on('error', () => resolve(Data.voices));
      } catch (e) {
        resolve(Data.voices);
      }
    });
  };

  registerVoiceEvents(Data.voices);
  syncVoices();

  ev.on(
    {
      cmd: ['elevenlabs'],
      listmenu: ['elevenlabs'],
      energy: 15,
      continue: true,
      tag: 'tts',
    },
    async ({ cht: c, continue: _continue }) => {
      let activeCht = c || cht;
      let query = (activeCht.q || '').trim();
      let voice = '';
      let text = '';

      if (query.includes('|')) {
        let parts = query.split('|');
        voice = (parts[0] || '').trim();
        text = parts.slice(1).join('|').trim();
      } else if (query.includes(' ')) {
        let parts = query.split(' ');
        voice = (parts[0] || '').trim();
        text = parts.slice(1).join(' ').trim();
      } else {
        voice = query;
      }

      if (!voice || !text) {
        await syncVoices();
        let listText = infos.voiceList
          ? infos.voiceList(Data.voices)
          : `List voice models:\n${(Data.voices || []).map((v) => `- ${v}`).join('\n')}\n\nContoh: _.elevenlabs jokowi|halo_ atau _.jokowi halo_`;
        return activeCht.reply(listText);
      }

      let ok = await _continue(15);
      if (!ok) return;

      try {
        await Exp.sendPresenceUpdate('recording', activeCht.id);
        let res = await fetch(
          `${api.xterm.url}/api/text2speech/elevenlabs?voice=${encodeURIComponent(voice)}&key=${api.xterm.key}&text=${encodeURIComponent(text)}`
        );

        let contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          let data = await res.json().catch(() => ({}));
          if (data?.list && Array.isArray(data.list) && data.list.length > 0) {
            updateVoiceList(data.list);
            let notFoundMsg = infos.voiceNotFound
              ? infos.voiceNotFound(data.msg || data.message, Data.voices)
              : `❗ *${data.msg || data.message || 'Voice model tidak tersedia'}*\n\nList voice models:\n${(Data.voices || []).map((v) => `- ${v}`).join('\n')}\n\nContoh: _.elevenlabs jokowi|halo_ atau _.jokowi halo_`;
            return activeCht.reply(notFoundMsg);
          }

          let limitMsg = infos.apiLimit
            ? infos.apiLimit(data.status, data.msg || data.message || 'Error')
            : {
                body: `❗ *API RESPONSE STATUS: ${data.status}*\n\n${data.msg || data.message || 'Error'}`,
                footer: `Harap Beli/Gunakan plan yang lebih tinggi untuk mendapatkan batas penggunaan yang lebih besar di https://termai.cc#pricing\nCek waktu reset dengan perintah: .cekapikey`,
              };
          return activeCht.reply(limitMsg.body, { footer: limitMsg.footer });
        }

        if (!Data.voices.some((v) => v.toLowerCase() === voice.toLowerCase())) {
          Data.voices.push(voice);
          registerVoiceEvents([voice]);
        }

        let audioBuffer = Buffer.from(await res.arrayBuffer());
        Exp.sendMessage(
          activeCht.id,
          {
            audio: audioBuffer,
            mimetype: 'audio/mpeg',
            ai: true,
            ptt: true,
          },
          { quoted: activeCht.reaction || activeCht }
        );
      } catch (err) {
        if (err?.name === 'TermaiApiError' || err?.apiError) {
          if (err.type === 'KEY_LIMIT' || err.type === 'FORBIDDEN' || err.type === 'FEATURE_LIMIT') {
            let limitMsg = infos.apiLimit
              ? infos.apiLimit(err.status, err.apiMsg || err.message)
              : {
                  body: `❗ *API RESPONSE STATUS: ${err.status}*\n\n${err.apiMsg || err.message}`,
                  footer: `Harap Beli/Gunakan plan yang lebih tinggi untuk mendapatkan batas penggunaan yang lebih besar di https://termai.cc#pricing\nCek waktu reset dengan perintah: .cekapikey`,
                };
            return activeCht.reply(limitMsg.body, { footer: limitMsg.footer });
          }
          await syncVoices();
          let notFoundMsg = infos.voiceNotFound
            ? infos.voiceNotFound(err.apiMsg || err.message, Data.voices)
            : `❗ *${err.apiMsg || err.message || 'Voice model tidak tersedia'}*\n\nList voice models:\n${(Data.voices || []).map((v) => `- ${v}`).join('\n')}\n\nContoh: _.elevenlabs jokowi|halo_ atau _.jokowi halo_`;
          return activeCht.reply(notFoundMsg);
        }
        return activeCht.reply(`❗ Error: ${err?.message || err}`);
      }
    }
  );

  ev.on(
    {
      cmd: ['gtts'],
      listmenu: ['gtts'],
      energy: 1,
      continue: true,
      tag: 'tts',
    },
    async ({ cht: c, continue: _continue }) => {
      let activeCht = c || cht;
      let query = (activeCht.q || '').trim();
      let [voice, ...textParts] = query.includes('|') ? query.split('|') : query.split(' ');
      voice = (voice || '').trim();
      let text = (textParts.join(query.includes('|') ? '|' : ' ') || '').trim();
      let txtreply2 = infos.gttsList
        ? infos.gttsList(leanguages)
        : `List leanguage:\n${Object.keys(leanguages)
            .map((a) => '- ' + a + ' [ ' + leanguages[a] + ' ]')
            .join('\n')}\n\nContoh: _.gtts id|halo_`;
      if (!(voice in leanguages)) return activeCht.reply(txtreply2);
      if (!text) return activeCht.reply(txtreply2);
      let ok = await _continue(1);
      if (!ok) return;
      await Exp.sendPresenceUpdate('recording', activeCht.id);
      let tts = gtts(voice);
      let name = `${Math.random()}.mp3`;
      let output = `${Math.random()}.opus`;
      await tts.save(name, text, function () {
        exec(
          `ffmpeg -i ${name} -ar 48000 -vn -c:a libopus ${output}`,
          async () => {
            await Exp.sendMessage(
              activeCht.id,
              {
                audio: { url: './' + output },
                mimetype: 'audio/mpeg',
                ptt: true,
              },
              { quoted: activeCht.reaction || activeCht }
            );
            await fs.unlinkSync(name);
            fs.unlinkSync(output);
          }
        );
      });
    }
  );
}

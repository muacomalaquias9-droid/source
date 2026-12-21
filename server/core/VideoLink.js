'use strict';

class VideoLink {
  static parse(value) {
    const raw = String(value || '').trim();
    if (!raw || raw.length > 300) return null;
    let u;
    try { u = new URL(raw); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else { const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/); if (m) id = m[1]; }
    }
    if (/^[\w-]{11}$/.test(id)) return { kind: 'youtube', url: raw, src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0' };
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = u.pathname.match(/(\d{6,12})/);
      if (m) return { kind: 'vimeo', url: raw, src: 'https://player.vimeo.com/video/' + m[1] + '?dnt=1' };
    }
    if (/\.(mp4|webm|ogv)$/i.test(u.pathname)) return { kind: 'file', url: raw, src: raw };
    return null;
  }
}

module.exports = VideoLink;

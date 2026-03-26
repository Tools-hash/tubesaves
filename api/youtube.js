import ytdl from '@distube/ytdl-core';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const { url, quality, type } = req.query;
    if (!url) {
      return res.status(400).json({ error: 'URL parameter required' });
    }
    return handleDownload(url, quality, type, res);
  }

  if (req.method === 'POST') {
    let body = '';
    await new Promise((resolve) => {
      req.on('data', chunk => { body += chunk; });
      req.on('end', resolve);
    });
    
    const { url } = JSON.parse(body);
    if (!url) {
      return res.status(400).json({ error: 'URL required' });
    }
    return handleVideoInfo(url, res);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

async function handleDownload(url, quality, type, res) {
  try {
    const videoId = ytdl.getURLVideoID(url);

    if (!ytdl.validateURL(url)) {
      throw new Error('Invalid YouTube URL');
    }

    const info = await ytdl.getInfo(url);
    
    let format;
    if (type === 'audio') {
      format = ytdl.chooseFormat(info.formats, { 
        filter: 'audioonly',
        quality: 'highestaudio'
      });
      res.setHeader('Content-Disposition', `attachment; filename="${info.videoDetails.title}.mp3"`);
      res.setHeader('Content-Type', 'audio/mpeg');
    } else {
      const qualityMap = {
        '144p': '144',
        '240p': '240',
        '360p': '360',
        '480p': '480',
        '720p': '720',
        '1080p': '1080'
      };
      
      const targetQuality = qualityMap[quality] || '720';
      
      format = ytdl.chooseFormat(info.formats, {
        quality: targetQuality,
        filter: 'videoandaudio'
      });
      
      if (!format || !format.hasVideo) {
        const videoFormat = ytdl.chooseFormat(info.formats, {
          quality: targetQuality,
          filter: 'videoonly'
        });
        const audioFormat = ytdl.chooseFormat(info.formats, {
          filter: 'audioonly',
          quality: 'highestaudio'
        });
        
        if (videoFormat && audioFormat) {
          format = ytdl.chooseFormat(info.formats, {
            quality: targetQuality,
            filter: 'videoandaudio'
          }) || info.formats.find(f => f.hasVideo && f.hasAudio && f.qualityLabel.includes('360')) || info.formats.find(f => f.hasVideo);
        }
      }
      
      res.setHeader('Content-Disposition', `attachment; filename="${info.videoDetails.title}.mp4"`);
      res.setHeader('Content-Type', 'video/mp4');
    }
    
    if (!format) {
      throw new Error('No suitable format found');
    }

    const stream = ytdl(url, { format });
    stream.pipe(res);
    
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: error.message || 'Failed to download' });
  }
}

async function handleVideoInfo(url, res) {
  try {
    if (!ytdl.validateURL(url)) {
      throw new Error('Invalid YouTube URL');
    }
    
    const info = await ytdl.getInfo(url);
    const formats = info.formats;

    const availableQualities = new Set();
    const videoFormats = [];
    
    formats.forEach(format => {
      if (format.hasVideo && format.hasAudio && format.qualityLabel) {
        const quality = format.qualityLabel;
        availableQualities.add(quality);
        videoFormats.push({
          quality: quality,
          qualityLabel: format.qualityLabel,
          container: format.container,
          bitrate: format.bitrate,
          contentLength: format.contentLength,
          itag: format.itag
        });
      }
    });
    
    const qualityOrder = ['144p', '240p', '360p', '480p', '720p', '1080p'];
    const sortedQualities = qualityOrder.filter(q => {
      return Array.from(availableQualities).some(avail => avail.includes(q));
    });

    const hasAudio = formats.some(f => f.hasAudio);

    const thumbnails = info.videoDetails.thumbnails;
    const bestThumbnail = thumbnails[thumbnails.length - 1]?.url || '';

    const duration = parseInt(info.videoDetails.lengthSeconds);
    const durationFormatted = `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`;
    
    res.status(200).json({
      success: true,
      title: info.videoDetails.title,
      duration: duration,
      durationFormatted: durationFormatted,
      thumbnail: bestThumbnail,
      author: info.videoDetails.author.name,
      views: info.videoDetails.viewCount,
      uploaded: info.videoDetails.uploadDate,
      availableQualities: sortedQualities.length > 0 ? sortedQualities : ['360p', '720p'],
      hasAudio: hasAudio,
      videoUrl: url
    });
    
  } catch (error) {
    console.error('Info error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to get video info',
      suggestion: 'Pastikan link YouTube valid dan video publik'
    });
  }
}
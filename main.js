const ENDPOINT = '/api/youtube';
const COOLDOWN_SECONDS = 30;

const urlInput = document.getElementById('urlInput');
const btnGo = document.getElementById('btnGo');
const statusEl = document.getElementById('statusEl');
const resultEl = document.getElementById('resultEl');
const thumbnail = document.getElementById('thumbnail');
const titleEl = document.getElementById('title');
const durationEl = document.getElementById('duration');
const authorEl = document.getElementById('author');
const viewsEl = document.getElementById('views');
const qualityBtns = document.querySelectorAll('.quality-btn');
const btnDownloadVideo = document.getElementById('btnDownloadVideo');
const btnDownloadAudio = document.getElementById('btnDownloadAudio');
const cooldownBox = document.getElementById('cooldownBox');
const cooldownTimer = document.getElementById('cooldownTimer');
const dlOverlay = document.getElementById('dlOverlay');
const dlText = document.getElementById('dlText');
const dlFill = document.getElementById('dlFill');

let currentVideoData = null;
let selectedQuality = '720p';
let cooldownActive = false;
let cooldownInterval = null;

function setStatus(msg, type = 'info') {
    statusEl.className = 'status show ' + type;
    const icons = { info: 'fa-circle-info', error: 'fa-circle-xmark', success: 'fa-circle-check' };
    statusEl.innerHTML = `<i class="fas ${icons[type]}"></i> ${msg}`;
}

function clearStatus() {
    statusEl.className = 'status';
    statusEl.innerHTML = '';
}

function startCooldown() {
    if (cooldownActive) return;

    cooldownActive = true;
    cooldownBox.classList.add('show');
    btnDownloadVideo.disabled = true;
    btnDownloadAudio.disabled = true;

    let remaining = COOLDOWN_SECONDS;

    function updateTimer() {
        const secs = remaining;
        cooldownTimer.textContent = `00:${secs.toString().padStart(2, '0')}`;

        if (remaining <= 0) {
            clearInterval(cooldownInterval);
            cooldownActive = false;
            cooldownBox.classList.remove('show');
            btnDownloadVideo.disabled = false;
            btnDownloadAudio.disabled = false;
            setStatus('✅ Cooldown selesai! Kamu dapat download lagi.', 'success');
        }
        remaining--;
    }

    updateTimer();
    cooldownInterval = setInterval(updateTimer, 1000);
}

function formatViews(views) {
    if (!views) return '0';
    if (views >= 1000000) return (views / 1000000).toFixed(1) + 'M';
    if (views >= 1000) return (views / 1000).toFixed(1) + 'K';
    return views.toString();
}

function selectQuality(quality) {
    selectedQuality = quality;
    qualityBtns.forEach(btn => {
        if (btn.dataset.quality === quality) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

async function fetchVideoInfo(url) {
    const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
    });

    if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to fetch');
    }

    return await res.json();
}

function downloadVideo(type) {
    if (!currentVideoData) return;
    if (cooldownActive) {
        setStatus('Cooldown aktif. Tunggu sebentar.', 'warning');
        return;
    }

    const url = currentVideoData.videoUrl;
    const quality = type === 'audio' ? null : selectedQuality;
    const downloadType = type === 'audio' ? 'audio' : 'video';
    const downloadUrl = `${ENDPOINT}?url=${encodeURIComponent(url)}&quality=${quality || ''}&type=${downloadType}`;

    dlOverlay.classList.add('show');
    dlFill.style.width = '0%';
    dlText.textContent = 'Memulai download...';

    setTimeout(() => {
        dlFill.style.width = '50%';
        dlText.textContent = 'Memproses...';

        setTimeout(() => {
            dlFill.style.width = '100%';
            dlText.textContent = 'Selesai!';

            setTimeout(() => {
                const a = document.createElement('a');
                a.href = downloadUrl;
                a.download = type === 'audio' ? 'audio.mp3' : 'video.mp4';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                dlOverlay.classList.remove('show');
                setStatus(`Download ${type === 'audio' ? 'audio' : 'video'} dimulai!`, 'success');
                startCooldown();
            }, 300);
        }, 300);
    }, 300);
}

btnGo.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
        setStatus('Masukkan link YouTube terlebih dahulu.', 'error');
        return;
    }
    if (!url.includes('youtube.com') && !url.includes('youtu.be')) {
        setStatus('Link harus dari domain youtube.com atau youtu.be', 'error');
        return;
    }

    resultEl.classList.remove('show');
    currentVideoData = null;
    clearStatus();

    btnGo.disabled = true;
    btnGo.innerHTML = '<span class="spin"></span> Memproses…';
    setStatus('Mengambil data video...', 'info');

    try {
        const data = await fetchVideoInfo(url);

        currentVideoData = data;
        thumbnail.src = data.thumbnail;
        titleEl.textContent = data.title.length > 50 ? data.title.slice(0, 47) + '...' : data.title;
        durationEl.textContent = data.durationFormatted;
        authorEl.textContent = data.author;
        viewsEl.textContent = formatViews(data.views);

        const availableQualities = data.availableQualities || ['360p', '480p', '720p', '1080p'];
        qualityBtns.forEach(btn => {
            const quality = btn.dataset.quality;
            if (availableQualities.includes(quality)) {
                btn.style.display = 'inline-block';
            } else {
                btn.style.display = 'none';
            }
        });

        if (availableQualities.includes('720p')) {
            selectQuality('720p');
        } else if (availableQualities.length > 0) {
            selectQuality(availableQualities[0]);
        }

        resultEl.classList.add('show');
        setStatus('✅ Video siap diunduh!', 'success');

    } catch (err) {
        setStatus(`Error: ${err.message}. Pastikan link valid dan video publik.`, 'error');
    } finally {
        btnGo.disabled = false;
        btnGo.innerHTML = '<i class="fas fa-arrow-right"></i> <span>Proses</span>';
    }
});

urlInput.addEventListener('keypress', e => {
    if (e.key === 'Enter') btnGo.click();
});

qualityBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        selectQuality(btn.dataset.quality);
    });
});

btnDownloadVideo.addEventListener('click', () => downloadVideo('video'));
btnDownloadAudio.addEventListener('click', () => downloadVideo('audio'));
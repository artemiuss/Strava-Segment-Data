const WIDGET_ID = 'strava-segment-data-widget';
const CONTENT_ID = 'strava-segment-data-content';
const PROGRESS_ID = 'strava-segment-data-progress';
const BUTTON_ID = 'strava-segment-data-button';

function getSegmentId() {
  return window.location.pathname.match(/\/segments\/(\d+)/)?.[1] || null;
}

function createBaseWidget() {
  const existing = document.getElementById(WIDGET_ID);
  if (existing) {
    return existing;
  }

  const container = document.createElement('div');
  container.id = WIDGET_ID;
  container.style.position = 'fixed';
  container.style.bottom = '10px';
  container.style.right = '10px';
  container.style.width = '280px';
  container.style.backgroundColor = 'rgba(0,0,0,0.86)';
  container.style.color = 'white';
  container.style.padding = '10px';
  container.style.borderRadius = '5px';
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.gap = '8px';
  container.style.zIndex = '10000';
  container.style.fontFamily = 'Arial, sans-serif';
  container.style.fontSize = '13px';
  container.style.boxShadow = '0 4px 14px rgba(0,0,0,0.28)';

  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  button.textContent = 'Load segment info';
  button.style.border = '0';
  button.style.borderRadius = '4px';
  button.style.padding = '8px 10px';
  button.style.backgroundColor = '#fc4c02';
  button.style.color = 'white';
  button.style.fontWeight = 'bold';
  button.style.cursor = 'pointer';
  button.style.width = '100%';

  button.addEventListener('click', () => {
    const segmentId = getSegmentId();
    if (!segmentId) {
      updateProgress('Cannot read segment id from this page.', 0, false);
      return;
    }

    button.disabled = true;
    button.style.opacity = '0.72';
    button.style.cursor = 'default';
    clearSegmentInfo();
    updateProgress('Starting segment request...', 5, true);

    chrome.runtime.sendMessage({ type: 'LOAD_SEGMENT_INFO', segmentId }, response => {
      button.disabled = false;
      button.style.opacity = '1';
      button.style.cursor = 'pointer';

      if (chrome.runtime.lastError) {
        updateProgress(chrome.runtime.lastError.message, 0, false);
        return;
      }

      if (!response?.ok) {
        updateProgress(response?.error || 'Failed to load segment info.', 0, false);
      }
    });
  });

  const progress = document.createElement('div');
  progress.id = PROGRESS_ID;
  progress.style.display = 'none';
  progress.style.flexDirection = 'column';
  progress.style.gap = '5px';

  const progressLabel = document.createElement('div');
  progressLabel.dataset.role = 'label';

  const progressTrack = document.createElement('div');
  progressTrack.style.height = '5px';
  progressTrack.style.backgroundColor = 'rgba(255,255,255,0.22)';
  progressTrack.style.borderRadius = '999px';
  progressTrack.style.overflow = 'hidden';

  const progressBar = document.createElement('div');
  progressBar.dataset.role = 'bar';
  progressBar.style.height = '100%';
  progressBar.style.width = '0%';
  progressBar.style.backgroundColor = '#fc4c02';
  progressBar.style.transition = 'width 180ms ease';

  progressTrack.appendChild(progressBar);
  progress.appendChild(progressLabel);
  progress.appendChild(progressTrack);

  const content = document.createElement('div');
  content.id = CONTENT_ID;

  container.appendChild(button);
  container.appendChild(progress);
  container.appendChild(content);
  document.body.appendChild(container);

  return container;
}

function updateProgress(text, percent, isActive) {
  const progress = document.getElementById(PROGRESS_ID);
  if (!progress) {
    return;
  }

  progress.style.display = 'flex';
  const label = progress.querySelector('[data-role="label"]');
  const bar = progress.querySelector('[data-role="bar"]');
  label.textContent = text;
  bar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  bar.style.backgroundColor = isActive ? '#fc4c02' : '#d9534f';
}

function clearSegmentInfo() {
  const content = document.getElementById(CONTENT_ID);
  if (content) {
    content.textContent = '';
  }
}

function showLoadedState() {
  const button = document.getElementById(BUTTON_ID);
  if (button) {
    button.style.display = 'none';
  }

  const progress = document.getElementById(PROGRESS_ID);
  if (progress) {
    progress.style.display = 'none';
  }
}

function renderSegmentInfo({ createdAt, createdById, athleteHtml }) {
  const content = document.getElementById(CONTENT_ID);
  if (!content) {
    return;
  }

  content.textContent = '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(athleteHtml, 'text/html');

  const athleteName = doc.querySelector('h1.athlete-name')?.textContent || 'Unknown';

  let athleteImage = '';
  const pageContainer = doc.querySelector('div.page.container');
  if (pageContainer) {
    const allElements = pageContainer.querySelectorAll('*');
    const largeJpgRegex = /https:\/\/[^"'\s>]+large\.jpg/;

    outer: for (const el of allElements) {
      if (!el.hasAttributes()) continue;
      for (const attr of el.attributes) {
        const match = attr.value.match(largeJpgRegex);
        if (match) {
          athleteImage = match[0];
          break outer;
        }
      }
    }
  }

  const athleteUrl = `https://www.strava.com/athletes/${createdById}`;
  const localCreatedAt = new Date(createdAt).toLocaleString(navigator.language, {
    dateStyle: 'full',
    timeStyle: 'short'
  });

  const info = document.createElement('div');
  info.style.display = 'flex';
  info.style.alignItems = 'center';
  info.style.gap = '10px';

  if (athleteImage !== '') {
    const image = document.createElement('img');
    image.src = athleteImage;
    image.style.width = '50px';
    image.style.height = '50px';
    image.style.borderRadius = '50%';
    image.style.flex = '0 0 auto';
    image.style.cursor = 'pointer';
    image.onclick = () => {
      window.open(athleteUrl, '_blank');
    };
    info.appendChild(image);
  }

  const textContainer = document.createElement('div');
  textContainer.style.minWidth = '0';

  const segmentCreatedText = document.createElement('div');
  segmentCreatedText.textContent = 'Segment created:';

  const athleteNameText = document.createElement('a');
  athleteNameText.href = athleteUrl;
  athleteNameText.textContent = athleteName;
  athleteNameText.style.color = 'white';
  athleteNameText.style.fontWeight = 'bold';
  athleteNameText.style.textDecoration = 'none';
  athleteNameText.style.cursor = 'pointer';
  athleteNameText.target = '_blank';

  const createdAtText = document.createElement('div');
  createdAtText.textContent = localCreatedAt;

  textContainer.appendChild(segmentCreatedText);
  textContainer.appendChild(athleteNameText);
  textContainer.appendChild(createdAtText);
  info.appendChild(textContainer);
  content.appendChild(info);

  console.log('Athlete Name:', athleteName);
  console.log('Athlete Image URL:', athleteImage);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SEGMENT_INFO_PROGRESS') {
    updateProgress(message.text, message.percent, true);
    return;
  }

  if (message.type === 'SEGMENT_INFO_LOADED') {
    renderSegmentInfo(message);
    showLoadedState();
    return;
  }

  if (message.type === 'SEGMENT_INFO_ERROR') {
    updateProgress(message.error || 'Failed to load segment info.', 0, false);
  }
});

createBaseWidget();

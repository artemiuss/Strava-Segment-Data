const API_DELAY_MS = 1000;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function sendProgress(tabId, text, percent) {
  chrome.tabs.sendMessage(tabId, {
    type: 'SEGMENT_INFO_PROGRESS',
    text,
    percent
  });
}

async function fetchWithDelay(url) {
  await delay(API_DELAY_MS);
  return fetch(url);
}

async function loadSegmentInfo(tabId, segmentId) {
  const historyUrl = `https://www.strava.com/athlete/segments/${segmentId}/history`;

  sendProgress(tabId, 'Waiting before segment API request...', 15);
  const historyResponse = await fetchWithDelay(historyUrl);
  if (!historyResponse.ok) {
    throw new Error(`Segment API request failed: ${historyResponse.status}`);
  }

  sendProgress(tabId, 'Reading segment data...', 45);
  const data = await historyResponse.json();
  const segment = data.segment || {};
  const createdAt = segment.created_at || 'Unknown';
  const createdById = segment.created_by_id || 'Unknown';

  const athleteUrl = `https://www.strava.com/athletes/${createdById}`;
  sendProgress(tabId, 'Waiting before athlete API request...', 65);
  const athleteResponse = await fetchWithDelay(athleteUrl);
  if (!athleteResponse.ok) {
    throw new Error(`Athlete API request failed: ${athleteResponse.status}`);
  }

  sendProgress(tabId, 'Reading athlete data...', 85);
  const athleteHtml = await athleteResponse.text();

  chrome.tabs.sendMessage(tabId, {
    type: 'SEGMENT_INFO_LOADED',
    createdAt,
    createdById,
    athleteHtml
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'LOAD_SEGMENT_INFO') {
    return false;
  }

  const tabId = sender.tab?.id;
  if (!tabId) {
    sendResponse({ ok: false, error: 'Cannot determine active tab.' });
    return false;
  }

  loadSegmentInfo(tabId, message.segmentId)
    .then(() => sendResponse({ ok: true }))
    .catch(error => {
      console.error('Error fetching segment or athlete data:', error);
      chrome.tabs.sendMessage(tabId, {
        type: 'SEGMENT_INFO_ERROR',
        error: error.message || 'Error fetching segment or athlete data.'
      });
      sendResponse({
        ok: false,
        error: error.message || 'Error fetching segment or athlete data.'
      });
    });

  return true;
});

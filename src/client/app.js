const byId = id => document.getElementById(id);
const form = byId('search');
const city = form.elements.namedItem('city');
const select = byId('place');
const submit = byId('submit');
const status = byId('status');
const error = byId('error');
const result = byId('result');
const gallery = byId('photos');
let activeRequest;

function clearChoices() {
  byId('choices').hidden = true;
  select.disabled = true;
  select.replaceChildren();
}

function cityLabel(place) {
  return [...new Set([place.name, place.admin1, place.country].filter(Boolean))].join(', ');
}

function addChoices(places) {
  select.replaceChildren(new Option('Select a city', ''));
  for (const place of places) select.add(new Option(cityLabel(place), String(place.id)));
  select.disabled = false;
  select.required = true;
  byId('choices').hidden = false;
  select.focus();
}

function creditLink(text, href) {
  const link = document.createElement('a');
  link.textContent = text;
  link.href = href;
  return link;
}

function createPhoto(photo) {
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.alt = photo.alt;
  image.loading = 'lazy';
  image.addEventListener('error', () => {
    const placeholder = document.createElement('div');
    placeholder.className = 'photo-placeholder';
    placeholder.append(creditLink(`View photo on ${photo.provider}`, photo.source));
    image.replaceWith(placeholder);
  }, { once: true });
  image.src = photo.image;
  const caption = document.createElement('figcaption');
  caption.append('By ', photo.creator, ' · ', creditLink(photo.provider, photo.source), ' · ',
    creditLink(photo.license, photo.licenseUrl));
  figure.append(image, caption);
  return figure;
}

function render(data) {
  const { place, weather, condition, recommendation, photos, usedFallback, imageError, pexelsEnabled, referenceCount } = data;
  byId('city-name').textContent = cityLabel(place);
  byId('temperature').textContent = `${weather.temperature_2m} °C`;
  byId('condition').textContent = condition;
  byId('feels').textContent = `${weather.apparent_temperature} °C`;
  byId('wind').textContent = `${weather.wind_speed_10m} km/h`;
  byId('explanation').textContent = recommendation.explanation;
  const imageStatus = byId('image-status');
  imageStatus.textContent = referenceCount ? 'Some images are clothing references for this weather.'
    : imageError && photos.length < 4 ? imageError.message
    : photos.length === 0 ? 'No photos were available in the gallery for this garment.'
      : photos.length < 4 ? `Found ${photos.length} of 4 photos after broadening the search.`
        : pexelsEnabled && usedFallback ? 'Some photos came from a broader search.' : '';
  imageStatus.hidden = !imageStatus.textContent;
  byId('pexels-credit').hidden = !pexelsEnabled;
  const photoSearch = byId('photo-search');
  photoSearch.hidden = photos.length === 4 && !referenceCount;
  photoSearch.replaceChildren(creditLink(`Browse ${recommendation.fallbackQuery} photos on Pexels`,
    `https://www.pexels.com/search/${encodeURIComponent(recommendation.fallbackQuery)}/`));
  gallery.replaceChildren(...photos.map(createPhoto));
  result.hidden = false;
  status.textContent = imageStatus.textContent
    ? `Weather for ${place.name}. ${imageStatus.textContent}`
    : `Weather and outfit ideas for ${place.name}.`;
}

city.addEventListener('input', clearChoices);
form.addEventListener('input', () => {
  if (!activeRequest) return;
  activeRequest.abort();
  activeRequest = undefined;
  submit.disabled = false;
  status.textContent = 'Submit to search with your updated choices.';
});
select.addEventListener('change', () => {
  if (select.value) form.requestSubmit();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (city.value.trim().length < 2) {
    error.textContent = 'Enter a city name with at least 2 characters.';
    error.hidden = false;
    city.focus();
    return;
  }
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  const params = new URLSearchParams(new FormData(form));
  if (select.value && !select.disabled) params.set('place', select.value);
  submit.disabled = true;
  status.textContent = 'Checking weather and finding outfit ideas…';
  error.hidden = true;
  result.hidden = true;
  try {
    const response = await fetch(`/api/wardrobe?${params}`, { signal: request.signal });
    const data = await response.json();
    if (activeRequest !== request) return;
    if (!response.ok) throw new Error(data.message);
    if (data.kind === 'choose_city') {
      status.textContent = 'Several cities matched your search.';
      addChoices(data.places);
    } else {
      render(data);
    }
  } catch (failure) {
    if (activeRequest !== request) return;
    status.textContent = '';
    error.textContent = failure instanceof Error && !['TypeError', 'SyntaxError'].includes(failure.name)
      ? failure.message : 'Could not load results. Check your connection and try again.';
    error.hidden = false;
  } finally {
    if (activeRequest === request) {
      activeRequest = undefined;
      submit.disabled = false;
    }
  }
});

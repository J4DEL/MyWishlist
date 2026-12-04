import { PRIORITIES, safeUrl } from '../shared/config.js';
import { html, icon, options, thumbnail } from './ui.js';

export const SORTS = [
  ['most', 'Most wanted'], ['least', 'Least wanted'], ['low', 'Lowest price'],
  ['high', 'Highest price'], ['new', 'Recently added'],
];
export const PRICES = [
  ['all', 'All prices'], ['under25', 'Under $25'], ['25to50', '$25–$50'],
  ['50to100', '$50–$100'], ['100to200', '$100–$200'], ['over200', 'Over $200'], ['custom', 'Custom price range'],
];

const bounds = {
  under25: [0, 2499], '25to50': [2500, 4999], '50to100': [5000, 9999],
  '100to200': [10000, 20000], over200: [20001, Infinity],
};
const currencyFormats = new Map();

export function priceLabel(item) {
  if (item.price === null || item.price === undefined) return 'Price not listed';
  if (!currencyFormats.has(item.currency)) {
    currencyFormats.set(item.currency, new Intl.NumberFormat('en-CA', {
      style: 'currency', currency: item.currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }));
  }
  return `${currencyFormats.get(item.currency).format(item.price / 100)} ${item.currency}`;
}

export function matchingItems(items, filters) {
  const selectedRange = bounds[filters.price] ?? [
    filters.min === '' ? 0 : Math.round(Number(filters.min) * 100),
    filters.max === '' ? Infinity : Math.round(Number(filters.max) * 100),
  ];
  return items.filter((item) => {
    if (filters.category && item.category_id !== filters.category) return false;
    return filters.price === 'all' || (item.price !== null && item.price >= selectedRange[0] && item.price <= selectedRange[1]);
  }).sort((left, right) => {
    const recent = right.created_at.localeCompare(left.created_at) || left.id.localeCompare(right.id);
    if (filters.sort === 'low' || filters.sort === 'high') {
      if (left.price === null) return right.price === null ? recent : 1;
      if (right.price === null) return -1;
      return (filters.sort === 'low' ? left.price - right.price : right.price - left.price) || recent;
    }
    if (filters.sort === 'new') return recent;
    return (filters.sort === 'least' ? left.priority - right.priority : right.priority - left.priority) || recent;
  });
}

export function CategoryFilter(categories, selected) {
  const choices = [{ id: '', name: 'All items' }, ...categories];
  return `<nav class="category-list" aria-label="Wishlist categories">
    ${choices.map((category) => `<button type="button" data-category="${html(category.id)}" aria-pressed="${category.id === selected}">
      ${html(category.name)}</button>`).join('')}
  </nav>`;
}

export function SortControl(selected) {
  return `<label class="toolbar-control"><span class="visually-hidden">Sort by</span><select id="sort-control">
    ${options(SORTS, selected)}</select>${icon('chevron')}</label>`;
}

export function PriceFilter(filters) {
  return `<label class="toolbar-control price-control">${icon('filter')}<span class="visually-hidden">Price filter</span>
    <select id="price-control">${options(PRICES, filters.price)}</select>${icon('chevron')}</label>`;
}

export function Rank(rank) {
  const value = Number(rank);
  return `<span class="rank" aria-label="${value} out of 5. ${html(PRIORITIES[value - 1])}" title="${html(PRIORITIES[value - 1])}">
    <span class="rank-bars" aria-hidden="true">${Array.from({ length: 5 }, (_, index) => `<i ${index < value ? 'class="filled"' : ''}></i>`).join('')}</span>
    <span aria-hidden="true">${value}/5</span></span>`;
}

export function WishlistCard(item, category) {
  const href = safeUrl(item.product_url);
  return `<a class="wishlist-card" href="${html(href)}" target="_blank" rel="noopener noreferrer">
    ${thumbnail(item.image_url)}
    <div class="card-copy">
      <div class="card-category">${html(category ?? 'Uncategorized')}</div>
      <h3>${html(item.name)}</h3>
      <div class="card-meta">${Rank(item.priority)}<span class="card-price">${html(priceLabel(item))}</span></div>
      ${item.notes ? `<p>${html(item.notes)}</p>` : ''}
    </div>
    <span class="outbound">${icon('link')}<span class="visually-hidden">Open product in a new tab</span></span>
  </a>`;
}

export function WishlistList(items, dataAvailable, totalItems) {
  if (!dataAvailable) return `<div class="empty-state" role="status">${icon('layers')}<h3>Connecting to the wishlist</h3><p>Loading the latest items.</p></div>`;
  if (!items.length) {
    return `<div class="empty-state">${icon('layers')}<h3>${totalItems ? 'No matching items' : 'Nothing on the list yet'}</h3>
      <p>${totalItems ? 'Try a different category or price range.' : 'New finds will appear here.'}</p>
      ${totalItems ? '<button type="button" class="button" data-clear-filters>Clear filters</button>' : ''}</div>`;
  }
  return items.map(({ item, category }) => WishlistCard(item, category)).join('');
}

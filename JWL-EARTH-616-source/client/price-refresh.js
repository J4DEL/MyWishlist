export async function refreshPrices(items, check, report) {
  const eligible = items.filter((item) => item.price_refresh_enabled);
  const summary = { total: eligible.length, refreshed: 0, unavailable: 0, stop: '' };
  for (const [index, item] of eligible.entries()) {
    report(index + 1, summary.total);
    try {
      await check(item.id);
      summary.refreshed++;
    } catch (failure) {
      if (![404, 409, 422].includes(failure.status)) {
        summary.stop = failure.message;
        break;
      }
      summary.unavailable++;
    }
  }
  return summary;
}

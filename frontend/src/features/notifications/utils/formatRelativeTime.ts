export function formatRelativeTime(
  date: string
) {
  const diff =
    Date.now() -
    new Date(date).getTime();

  const minutes =
    Math.floor(diff / 60000);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours =
    Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hr ago`;
  }

  const days =
    Math.floor(hours / 24);

  return `${days} day${
    days > 1 ? "s" : ""
  } ago`;
}
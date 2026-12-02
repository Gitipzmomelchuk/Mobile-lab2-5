import { TaskCategory } from '../models/task.model';

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  study: '#3880ff',
  work: '#eb445a',
  home: '#2dd36f',
  other: '#92949c',
};

export function getCategoryColor(category: TaskCategory): string {
  return CATEGORY_COLORS[category];
}

export function getMarkerIcon(category: TaskCategory): google.maps.Icon {
  const color = getCategoryColor(category);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
    <path fill="${color}" stroke="#fff" stroke-width="2" d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 30 18 30s18-16.5 18-30C36 8.06 27.94 0 18 0z"/>
    <circle fill="#fff" cx="18" cy="18" r="8"/>
  </svg>`;

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(36, 48),
    anchor: new google.maps.Point(18, 48),
  };
}

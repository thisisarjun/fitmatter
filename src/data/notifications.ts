import * as Notifications from 'expo-notifications';

const CHANNEL = 'daily-reminder';
let channelReady = false;

export async function askPermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function scheduleAt(times: Date[], text: string) {
  if (!channelReady) {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Daily reminder',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    channelReady = true;
  }
  for (const date of times) {
    await Notifications.scheduleNotificationAsync({
      content: { body: text },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
}

export async function cancelAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

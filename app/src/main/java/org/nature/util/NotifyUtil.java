package org.nature.util;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.speech.tts.TextToSpeech;
import org.nature.R;

import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

import static android.app.NotificationManager.IMPORTANCE_DEFAULT;
import static android.content.Context.NOTIFICATION_SERVICE;
import static org.nature.config.Config.CHANNEL_ID;
import static org.nature.config.Config.CHANNEL_NAME;

/**
 * 提示消息工具
 * @author Nature
 * @version 1.0.0
 * @since 2024/1/5
 */
public class NotifyUtil {

    /**
     * 启动notification的id，两次启动应是同一个id
     */
    public final static int NOTIFICATION_ID = 1;
    /**
     * 消息发送管理器
     */
    private static NotificationManager manager;
    /**
     * ID计数器
     */
    private static AtomicInteger counter;
    /**
     * tts实例
     */
    private static TextToSpeech tts;

    /**
     * 初始化
     */
    public static void init() {
        manager = (NotificationManager) CtxUtil.get().getSystemService(NOTIFICATION_SERVICE);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL_ID, CHANNEL_NAME, IMPORTANCE_DEFAULT));
        counter = new AtomicInteger(1);
        tts = new TextToSpeech(CtxUtil.get(), status -> {
            if (status != TextToSpeech.SUCCESS) {
                throw new RuntimeException("tts init failed:" + status);
            }
            int result = tts.setLanguage(Locale.CHINESE);
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                throw new RuntimeException("tts set language failed");
            }
        });
    }

    /**
     * 通知
     * @param title   标题
     * @param content 内容
     */
    public static void notify(String title, String content) {
        manager.notify(NOTIFICATION_ID, notification(title, content));
    }

    /**
     * 通知
     * @param title   标题
     * @param content 内容
     */
    public static void notifyOne(String title, String content) {
        manager.notify(counter.incrementAndGet(), notification(title, content));
    }

    /**
     * 语音提示
     * @param text 文本
     */
    public static void speak(String text) {
        if (tts == null) {
            return;
        }
        tts.speak(text, TextToSpeech.QUEUE_ADD, null, null);
    }

    /**
     * 创建通知对象
     * @return Notification
     */
    public static Notification notification(String title, String content) {
        return new Notification.Builder(CtxUtil.get(), CHANNEL_ID)
                .setSmallIcon(R.drawable.app_icon)
                .setContentTitle(title)
                .setContentText(content)
                .build();
    }
}
# 霓虹突袭 · NEON STRIKE

一款运行在 Android 上的横屏太空射击小游戏，纯 Canvas 实现，无外部依赖，可离线游玩。

## 玩法

- **移动**：手指在屏幕拖动战机，或用键盘 `A` / `D`、`←` / `→`
- **开火**：自动开火，无需按键
- **暂停**：点击屏幕顶部中央的按钮，或按 `P`
- **得分**：击落敌机得分，连击有额外奖励；Tank 型敌机血量高、分数多，还会发射子弹
- **关卡**：随得分提升等级，敌机更快、更密集，等级 3 起战机增加中路弹道

别让敌机突破底部防线，生命耗尽任务结束。最高分保存在本地。

## 下载安装

当前版本 **v1.1**。前往本仓库的 [Releases](../../releases) 页面下载最新的 `neon-strike-v*.apk`，或直接使用仓库 `apk/` 目录下的安装包，安装到 Android 手机即可（需允许安装未知来源应用）。

每次推送到 `main` 分支，GitHub Actions 会自动构建并发布新版 APK。

## 本地构建

需要 JDK 17 与 Android SDK（platform 34、build-tools 34.0.0）。

```bash
# 在 local.properties 中配置 sdk.dir
./gradlew assembleRelease
# 产物：app/build/outputs/apk/release/app-release.apk
```

调试构建：

```bash
./gradlew assembleDebug
```

## 项目结构

```
app/src/main/
  assets/index.html                              # 游戏本体（HTML + CSS + JS 单文件）
  java/com/claudearena/game/MainActivity.java    # 全屏 WebView 容器
  res/mipmap-*/                                  # 应用图标（各屏幕密度 + 圆形版）
  AndroidManifest.xml
```

## 技术栈

- Android WebView + 全屏沉浸式
- HTML5 Canvas 2D + WebAudio 音效
- Gradle 8.7 + Android Gradle Plugin 8.6.1

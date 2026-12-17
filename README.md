# 霓虹游戏厅 · ARENA

一款运行在 Android 上的**纯 2D 霓虹风格游戏合集 App**：3 款游戏，全部 Canvas 2D 绘制，霓虹发光质感、粒子特效，全部可完整通关。轻量、流畅、可离线游玩。

当前版本 **v1.7**。

> v1.7 起改回纯 2D 路线：移除 Three.js 与「方块纪元」，专注打磨三款 2D 小游戏的手感与关卡。

## 三款游戏

| 游戏 | 玩法 | 关卡 |
|------|------|------|
| **霓虹突袭** NEON STRIKE | 2D 太空射击：霓虹战机自动开火，多种敌机（侦察机/蛇形机/重甲）、敌方弹幕、连击计分、火力/生命道具，第 10 关击毁母舰核心 BOSS | 10 关 |
| **幻彩打砖块** BRICK BREAKER | 2D 弹球消砖：彩色霓虹砖块、破碎粒子、连击、加宽挡板/多球/生命道具，每关不同布局，逐级加速 | 10 关 |
| **霓虹贪吃蛇** NEON SNAKE | 2D 网格贪吃蛇：圆润霓虹蛇身、发光能量豆（金色 +2）、障碍递增、速度递增 | 10 关 |

每款游戏都经过真实浏览器端到端测试，10 关 + 通关结算流程全部可走通。

## 操作

- **霓虹突袭**：`A` `D` / `←` `→` / `W` `S` 移动（或触屏拖动战机），自动开火
- **打砖块**：`A` `D` / `←` `→` 控制挡板（或触屏拖动），点击屏幕 / 空格发球
- **贪吃蛇**：方向键 / `WASD` / 触屏滑动转向

每个游戏进度单独保存在本地，大厅卡片会显示通关进度。

## 下载安装

前往本仓库的 [Releases](../../releases) 页面下载最新 APK，或直接使用仓库 `apk/` 目录下的安装包，安装到 Android 手机即可（需允许安装未知来源应用）。每次推送到 `main` 分支，GitHub Actions 会自动构建并发布 Release。

## 本地构建

需要 JDK 17 与 Android SDK（platform 34、build-tools 34.0.0），在 `local.properties` 中配置 `sdk.dir`。

```bash
./gradlew assembleRelease
# 产物：app/build/outputs/apk/release/app-release.apk
```

## 项目结构

```
app/src/main/
  assets/
    index.html            # 游戏大厅 + 场景管理 + 主循环（单 canvas 纯 2D）
    core.js               # 公共引擎（缩放/输入/音频/存档/发光绘图/星空/场景管理）
    games/neon.js         # 霓虹突袭（10 关 + 母舰 BOSS）
    games/brick.js        # 幻彩打砖块（10 关）
    games/snake.js        # 霓虹贪吃蛇（10 关）
  java/.../MainActivity.java   # 全屏 WebView 容器
  res/mipmap-*/                 # 应用图标
  AndroidManifest.xml
```

## 技术栈

- Android WebView（全屏沉浸）
- 纯 Canvas 2D 渲染：霓虹发光（shadowBlur）、粒子系统、发光球/文字、星空背景
- WebAudio 音效 + localStorage 存档
- 多点触控 + 键盘双支持
- Gradle 8.7 + Android Gradle Plugin 8.6.1

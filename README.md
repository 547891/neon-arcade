# 霓虹游戏厅 · ARENA

一款运行在 Android 上的**游戏合集 App**，内含水准不同的 4 款游戏，每款 10 关、全部可完整通关。纯 Canvas + WebView 实现，无外部依赖，可离线游玩。

当前版本 **v1.2**。

## 四款游戏

| 游戏 | 玩法 | 关卡 |
|------|------|------|
| **霓虹突袭** NEON STRIKE | 横版太空射击，拖动/键盘移动、自动开火，每关击落敌机配额后迎战母舰守卫 BOSS | 10 关 |
| **方块纪元** BLOCK REALM | 俯视角方块沙盒：挖方块、打生物、找传送门。**4 个维度**：主世界、下界、末地、**筛界** | 10 关 |
| **幻彩打砖块** BRICK BREAKER | 弹球打砖，挡板接球，道具（加宽/加速/加命），每关不同砖块布局 | 10 关 |
| **霓虹贪吃蛇** NEON SNAKE | 经典吞噬，障碍随关卡增多、速度递增，吃满目标心数过关 | 10 关 |

### 方块纪元 · 四维度与筛界生物

- **主世界**：猪、牛、僵尸、骷髅、蜘蛛
- **下界**：猪人、恶魂（远程）、岩浆怪
- **末地**：末影人、末影蠹、蜘蛛
- **筛界**（卡哇伊粉色风格）：
  - **筛壳**、**筛髅** — 小怪
  - **筛傀儡** — 精英怪
  - **筛龙** — 最终 BOSS（第 10 关击败即通关）

## 操作

- **霓虹突袭**：拖动战机 / `A` `D` `←` `→` 移动，自动开火，`P` 暂停
- **方块纪元**：`WASD` / 方向键移动，空格或点击攻击/挖方块，`P` 暂停
- **打砖块**：拖动 / `A` `D` 控制挡板，点击或空格发球
- **贪吃蛇**：方向键 / `WASD` / 滑动控制，`P` 暂停

每个游戏进度单独保存在本地，大厅卡片会显示通关进度。

## 下载安装

前往本仓库的 [Releases](../../releases) 页面下载最新 APK，或直接使用仓库 `apk/` 目录下的安装包，安装到 Android 手机即可（需允许安装未知来源应用）。每次推送到 `main` 分支，GitHub Actions 会自动构建、回传 APK 并发布 Release。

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
    index.html            # 游戏大厅 + 场景管理 + 主循环
    core.js               # 公共引擎（缩放/输入/音频/存档/UI/场景管理）
    games/neon.js         # 霓虹突袭（10 关）
    games/craft.js        # 方块纪元（4 维度 10 关）
    games/brick.js        # 幻彩打砖块（10 关）
    games/snake.js        # 霓虹贪吃蛇（10 关）
  java/.../MainActivity.java   # 全屏 WebView 容器
  res/mipmap-*/                 # 应用图标
  AndroidManifest.xml
```

## 技术栈

- Android WebView + 全屏沉浸式
- HTML5 Canvas 2D + WebAudio 音效
- Gradle 8.7 + Android Gradle Plugin 8.6.1

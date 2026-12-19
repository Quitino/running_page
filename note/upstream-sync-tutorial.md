# 从上游仓库同步更新教程

> 如何将原作者 (yihong0618/running_page) 的更新同步到你的仓库 (Quitino/running_page)
> 更新日期：2026-12-19
>
> 合并前必须备份完整仓库（包括忽略文件），在独立分支操作并检查自动合并后的个人数据。

---

## 0. 你的仓库现状说明

你的仓库当前已配置好 remote：

```bash
$ git remote -v
origin    https://github.com/Quitino/running_page.git (fetch)
origin    https://github.com/Quitino/running_page.git (push)
upstream  https://github.com/yihong0618/running_page.git (fetch)
upstream  https://github.com/yihong0618/running_page.git (push)
```

```
┌──────────────────────────────────────────────────────┐
│                     GitHub 服务器                      │
│                                                       │
│  ┌───────────────────┐     ┌───────────────────────┐ │
│  │ yihong0618/        │     │ Quitino/              │ │
│  │ running_page       │     │ running_page          │ │
│  │                    │     │                       │ │
│  │ (上游仓库)         │     │ (你的仓库)             │ │
│  │ 原作者维护          │     │ 你的修改 + 数据        │ │
│  └────────┬───────────┘     └───────────┬───────────┘ │
│           │                             │             │
└───────────│─────────────────────────────│─────────────┘
            │                             │
            │  upstream                   │  origin
            │  (上游远程)                  │  (默认远程)
            │  已配置 ✓                    │  已配置 ✓
            │                             │
            └──────────┐    ┌─────────────┘
                       │    │
                       v    v
              ┌────────────────────┐
              │  你的本地仓库       │
              │  (电脑上的代码)     │
              │                    │
              │  master 分支       │
              └────────────────────┘
```

---

## 1. 同步操作流程

### 1.1 完整流程图

```
┌─────────────────────────────────────────────────────┐
│                  同步更新流程                         │
│                                                      │
│  Step 1: 获取上游最新代码                             │
│  ┌─────────────────────────────────┐                │
│  │ git fetch upstream              │                │
│  │                                 │                │
│  │ 从 yihong0618/running_page      │                │
│  │ 下载最新提交到本地               │                │
│  │ (不会修改你的文件)               │                │
│  └──────────────┬──────────────────┘                │
│                 │                                    │
│                 v                                    │
│  Step 2: 从 master 创建同步分支                       │
│  ┌─────────────────────────────────┐                │
│  │ git switch -c sync/upstream master│              │
│  └──────────────┬──────────────────┘                │
│                 │                                    │
│                 v                                    │
│  Step 3: 合并上游代码                                │
│  ┌─────────────────────────────────┐                │
│  │ git merge --no-commit upstream/master │           │
│  │                                 │                │
│  │ 合并上游，先检查再提交           │                │
│  └──────────────┬──────────────────┘                │
│                 │                                    │
│          ┌──────+──────┐                            │
│          │  有冲突？    │                            │
│          └──────┬──────┘                            │
│         ┌───NO──┴──YES───┐                          │
│         │                │                          │
│         v                v                          │
│  ┌──────+──────┐  ┌─────+───────┐                  │
│  │ 自动合并成功 │  │ 手动解决冲突 │                  │
│  │             │  │ → 见第3节    │                  │
│  └──────┬──────┘  └─────┬───────┘                  │
│         │               │                          │
│         └───────┬───────┘                          │
│                 v                                    │
│  Step 4: 验证、提交并检查远程是否更新                │
│  ┌─────────────────────────────────┐                │
│  │ 快进 master 后再推送            │                │
│  └─────────────────────────────────┘                │
│                                                      │
│  完成！GitHub Actions 会自动触发构建部署              │
└─────────────────────────────────────────────────────┘
```

### 1.2 逐步命令

```bash
# 检查干净的工作区并备份到仓库外（路径必须不存在）
git status --short --branch
backup="../running_page-backup-$(date +%Y%m%d-%H%M%S)"
test ! -e "$backup" && cp -a . "$backup"

# 获取远程状态和上游 master
git fetch origin
git fetch --no-tags upstream '+refs/heads/master:refs/remotes/upstream/master'
git status --short --branch
git log --oneline master..origin/master
git log --oneline master..upstream/master

# 确认本地 master 与 origin/master 一致后，新建同步分支
git switch -c sync/upstream-update master
git merge --no-ff --no-commit upstream/master
```

合并后按第 3 节检查、解决冲突和验证，即使没有冲突也要核对个人数据。不要对共享的 `master` 使用 rebase 或强制推送；自动同步任务可能正在产生新提交。

---

## 2. 同步前的准备

### 2.1 检查清单

```
□ 确保本地没有未提交的修改
  git status  → 应该是 "nothing to commit, working tree clean"

□ 获取 origin 并确认 master 与 origin/master 一致
  git fetch origin
  git status --short --branch
  git log --oneline master..origin/master

□ 查看上游有哪些新变化
  git fetch upstream
  git log master..upstream/master --oneline
  (显示上游有哪些你还没有的提交)

□ 在仓库外复制完整备份，包括被忽略的配置和未跟踪文件
```

### 2.2 查看上游变化详情

```bash
# 查看上游新提交的概要
git log master..upstream/master --oneline

# 查看哪些文件被修改了
git diff "$(git merge-base master upstream/master)" upstream/master --stat

# 查看某个具体文件的变化
git diff "$(git merge-base master upstream/master)" upstream/master -- .github/workflows/run_data_sync.yml
```

---

## 3. 冲突处理指南

### 3.1 什么时候会产生冲突？

当你和原作者修改了**同一个文件的同一部分**时，Git 无法自动合并。

**这个项目中冲突风险分析：**

```
高冲突风险的文件（你修改过的个性化配置）:
┌──────────────────────────────────────────────┐
│                                               │
│  src/static/site-metadata.ts                  │
│  └→ siteTitle, siteUrl, logo, navLinks        │
│     你修改了站点标题和链接                     │
│                                               │
│  .github/workflows/run_data_sync.yml          │
│  └→ RUN_TYPE, ATHLETE, TITLE, GITHUB_NAME     │
│     你修改了环境变量为自己的配置               │
│                                               │
│  src/static/activities.json                   │
│  └→ 你的跑步数据（每次同步都会变）             │
│     原作者的数据也在变                         │
│                                               │
│  run_page/data.db                             │
│  └→ 二进制文件，无法文本合并                   │
│                                               │
│  assets/*.svg                                 │
│  └→ 你的海报和原作者的海报不同                 │
│                                               │
└──────────────────────────────────────────────┘

低冲突风险的文件（你通常不会修改的）:
┌──────────────────────────────────────────────┐
│  src/components/**                            │
│  src/pages/**                                 │
│  src/hooks/**                                 │
│  src/themes/classic/utils/const.ts             │
│  run_page/*.py                                │
│  package.json / pyproject.toml                │
│  vite.config.ts                               │
└──────────────────────────────────────────────┘
```

### 3.2 解决冲突的步骤

当 `git merge upstream/master` 提示冲突时：

```bash
# 1. 查看哪些文件有冲突
git status
```

输出类似：
```
Unmerged paths:
  both modified:   src/static/site-metadata.ts
  both modified:   .github/workflows/run_data_sync.yml
```

```bash
# 2. 打开冲突文件，查找冲突标记
```

冲突文件中会有这样的标记：
```
<<<<<<< HEAD
  siteTitle: '路古在路上',           ← 你的版本
  siteUrl: 'https://quitino.github.io',
=======
  siteTitle: 'Running Page',         ← 上游版本
  siteUrl: 'https://yihong.run',
>>>>>>> upstream/master
```

**解决方法：** 保留你想要的版本，删除冲突标记：

```typescript
  siteTitle: '路古在路上',
  siteUrl: 'https://quitino.github.io',
```

### 3.3 各类文件的处理策略

| 文件 | 策略 | 说明 |
|------|------|------|
| `src/static/site-metadata.ts` | **保留你的版本** | 纯个人配置 |
| `run_data_sync.yml` | **合并：保留你的变量值 + 接受上游逻辑更新** | env 部分保留你的值，steps 部分接受上游新增/修改 |
| `src/static/activities.json` | **保留你的数据** | 下次同步会重新生成 |
| `run_page/data.db` | **保留你的数据库** | `git checkout --ours run_page/data.db` |
| `assets/` 中的统计 SVG | **保留你的 SVG** | 公共资源可能需要上游更新，不能整目录覆盖 |
| `config.yml` 和主题配置 | **检查并保留个人设置** | 上游 3.0 使用新的配置文件和主题架构 |
| `imported.json` | **保留你的版本** | 这是你的已导入记录 |
| **其他代码文件** | **接受上游更新** | 这是你想要的新功能和修复 |

### 3.4 保护个人数据

```bash
# 在已核对的个人数据路径上，恢复合并前的版本（包括暂存区）
git restore --source=HEAD --staged --worktree -- \
  GPX_OUT TCX_OUT FIT_OUT activities Workouts \
  run_page/data.db src/static/activities.json imported.json \
  ':(glob)assets/github*.svg' ':(glob)assets/mol*.svg' \
  ':(glob)assets/year*.svg' assets/grid.svg

# 验证上述路径没有偏离合并前的 HEAD
git diff --exit-code HEAD -- \
  GPX_OUT TCX_OUT FIT_OUT activities Workouts \
  run_page/data.db src/static/activities.json imported.json \
  ':(glob)assets/github*.svg' ':(glob)assets/mol*.svg' \
  ':(glob)assets/year*.svg' assets/grid.svg
```

上游修改了你已删除的个人文件时，可能产生 modify/delete 冲突，需先确认文件确实只属于上游，再单独移除。还要查看完整差异，识别清单外新增的个人数据。不要对整个 `assets/` 执行 `git add` 来解决冲突。

### 3.5 解决完冲突后

```bash
git diff --name-only --diff-filter=U
git diff --cached --stat
pnpm install --frozen-lockfile
pnpm run check
pnpm run build
git commit
```

确认个人配置、数据和代码均已检查且测试通过，再执行 `git fetch origin`。如果 `origin/master` 已更新，先处理新提交，不要覆盖；否则切回 `master`，用 `git merge --ff-only sync/upstream-update` 快进，再执行 `git push origin master`。推送可能触发 GitHub Actions 和部署。

### 3.6 放弃合并（如果搞砸了）

```bash
# 合并过程中放弃（还没 commit）
git merge --abort

# 回到合并前的状态，重新来过
```

---

## 4. 多账号配置（公司电脑场景）

> 如果你的电脑全局配置的是公司 Git 账号，但这个项目需要用个人 GitHub 账号。

### 4.1 设置本项目的提交身份

```bash
cd /path/to/running_page

# 仅对本项目生效（不加 --global）
git config user.name "Quitino"
git config user.email "booofeng@163.com"

# 验证
git config user.name           # → Quitino（本项目）
git config --global user.name  # → 公司账号（不受影响）
```

### 4.2 SSH 多密钥方案（推荐）

```
原理:
┌──────────────────────────────────────────────────────┐
│  ~/.ssh/                                              │
│                                                       │
│  id_ed25519          ← 公司 SSH 密钥                  │
│  │                      绑定公司 GitHub 账号            │
│  │                      用于: git@github.com:公司/...  │
│  │                                                    │
│  id_ed25519_personal ← 个人 SSH 密钥 (新生成)          │
│                         绑定个人 GitHub 账号            │
│                         用于: git@github-personal:...  │
│                                ↑ 自定义别名             │
│                                                       │
│  config              ← SSH 配置文件                    │
│                         根据 Host 别名选择不同密钥       │
└──────────────────────────────────────────────────────┘
```

**Step 1: 生成个人 SSH 密钥**

```bash
ssh-keygen -t ed25519 -C "booofeng@163.com" -f ~/.ssh/id_ed25519_personal
```

**Step 2: 添加公钥到 GitHub**

```bash
cat ~/.ssh/id_ed25519_personal.pub
# 复制输出 → GitHub Settings → SSH keys → Add
```

**Step 3: 配置 SSH 别名**

编辑 `~/.ssh/config`：

```
# 公司 GitHub（默认）
Host github.com
    HostName github.com
    User git
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes

# 个人 GitHub（别名）
Host github-personal
    HostName github.com
    User git
    IdentityFile ~/.ssh/id_ed25519_personal
    IdentitiesOnly yes
```

**Step 4: 修改 remote 地址**

```bash
git remote set-url origin git@github-personal:Quitino/running_page.git
```

**Step 5: 测试**

```bash
ssh -T github-personal
# → Hi Quitino! You've been authenticated...
```

### 4.3 HTTPS + Personal Access Token（备选）

```bash
# 1. GitHub → Settings → Developer settings → Personal access tokens → 生成
# 2. 修改 remote
git remote set-url origin https://Quitino:<TOKEN>@github.com/Quitino/running_page.git
```

> 安全提醒：Token 明文存在 `.git/config` 中。SSH 方案更安全。

---

## 5. 最佳实践

### 5.1 减少冲突的建议

```
┌─────────────────────────────────────────────────────┐
│  减少冲突的策略                                       │
│                                                      │
│  1. 集中自定义配置                                    │
│     把个性化修改集中在少数文件中:                      │
│     ● site-metadata.ts (站点信息)                    │
│     ● run_data_sync.yml (环境变量部分)               │
│     尽量不改 const.ts 和其他源码                      │
│                                                      │
│  2. 不修改核心代码                                    │
│     尽量不改动 src/components/ 和 run_page/ 下的      │
│     Python 脚本，这样上游更新可以无冲突合入            │
│                                                      │
│  3. 频繁同步                                         │
│     不要等太久才同步，积累的差异越多冲突越多           │
│     建议每 1-2 个月同步一次                           │
│                                                      │
│  4. 同步前将完整仓库复制到仓库外                       │
│     备份分支不包含未跟踪和被忽略的文件                 │
└─────────────────────────────────────────────────────┘
```

### 5.2 推荐的同步频率

```
上游更新频率    建议同步频率      原因
──────────────────────────────────────────
活跃开发期     每 2-4 周         避免积累大量差异
稳定维护期     每 1-3 个月       有新功能时同步
重大版本       立即同步          获取重要更新和 bug 修复
```

### 5.3 查看上游是否有更新

```bash
# 方法1：命令行
git fetch upstream
git log master..upstream/master --oneline
# 如果没有输出 → 已是最新

# 方法2：GitHub 网页
# 打开 https://github.com/yihong0618/running_page/commits/master
# 查看最近的提交日期
```

---

## 6. 常见问题 FAQ

### Q1: upstream remote 不存在？

```bash
# 添加 upstream
git remote add upstream https://github.com/yihong0618/running_page.git

# 验证
git remote -v
```

### Q2: merge 后发现合错了？

```bash
# 合并尚未提交：放弃进行中的合并
git merge --abort
```

合并提交后不要直接重置共享分支；先核对当前分支、远程更新及备份，再选择安全的回退方式。

### Q3: 我的仓库不是通过 GitHub Fork 创建的，能用 "Sync fork" 按钮吗？

不能。GitHub 网页上的 "Sync fork" 按钮只对通过 Fork 按钮创建的仓库可用。但这**不影响**通过命令行同步——`git remote add upstream` + `git merge` 功能完全一样。

### Q4: 想建立 Fork 关系怎么办？

**方案一：重新 Fork + 迁移数据**

1. Fork 原仓库 → 得到新的 Quitino/running_page-new
2. 旧仓库改名 → running_page_backup
3. 新 Fork 改名 → running_page
4. 迁移数据文件和配置到新 Fork
5. 配置 Secrets 和 Pages

**方案二：联系 GitHub Support**

发邮件给 support@github.com 请求转换。不保证同意。

### Q5: 同步后 GitHub Actions 失败？

检查：
1. Secrets 是否存在且有效
2. 工作流文件是否在合并中被覆盖（RUN_TYPE 变回 pass）
3. Python 依赖是否有变化（requirements.txt 更新了）

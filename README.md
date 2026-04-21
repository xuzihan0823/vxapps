# 微信小程序开黑预约系统后端

基于微信云开发的后端骨架，包含以下领域云函数：

- `auth`
- `user`
- `group`
- `team`
- `game`
- `reservation`
- `readyCheck`
- `chat`
- `notification`
- `scheduler`
- `admin`

## 目录结构

```text
cloudfunctions/        云函数入口
shared/                共享运行时、权限、数据访问与业务服务
scripts/               初始化脚本与示例数据
tests/                 不依赖云环境的基础单元测试
```

## 调用约定

每个云函数统一接收：

```json
{
  "action": "具体动作名",
  "...payload": "动作参数"
}
```

例如：

```js
wx.cloud.callFunction({
  name: 'team',
  data: {
    action: 'createTeam',
    name: '周末开黑队',
    type: 'persistent'
  }
});
```

返回结构统一为：

```json
{
  "ok": true,
  "data": {}
}
```

或

```json
{
  "ok": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "错误描述"
  }
}
```

## 环境变量

- `SUPER_ADMIN_OPENIDS`: 逗号分隔的超级管理员 OpenID 白名单
- `DEFAULT_INVITE_EXPIRES_HOURS`: 邀请码有效期，默认 `24`
- `READY_REMINDER_INTERVAL_MINUTES`: 未就绪提醒间隔，默认 `5`
- `READY_REMINDER_MAX_MINUTES`: 未就绪提醒总时长，默认 `30`

## 初始化建议

1. 安装依赖：`npm install`
2. 将 `shared/` 与 `cloudfunctions/` 同步到小程序云开发环境
3. 运行内部脚本或调用 `game.adminSeedGames` 初始化游戏库
4. 为 `scheduler.tick` 和 `notification.dispatchPendingNotifications` 配置定时触发

## 备注

- 首个超级管理员通过 `SUPER_ADMIN_OPENIDS` 自动引导写入 `admins`
- 被封禁用户允许登录和只读访问，但所有写操作都会被拦截
- 小程序前台铃声由前端消费 `notification.pullInAppAlerts` 的结果后自行播放

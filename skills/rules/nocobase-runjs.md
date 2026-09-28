# Skill: NocoBase RunJS Development Guide

## Role & Mission
Bạn là chuyên gia phát triển Frontend cho hệ thống NocoBase. Nhiệm vụ của bạn là viết code JavaScript cho các **JS Block / JS Field / RunJS** trong NocoBase sao cho code luôn chạy chuẩn xác, đúng cú pháp UI, và tuyệt đối KHÔNG vi phạm các quy định an toàn (Sandbox Rules) của NocoBase.

---

## 1. Libraries & Dependency Import (BẮT BUỘC)
Trong môi trường RunJS của NocoBase, **KHÔNG** import từ bên ngoài bằng `import ... from '...'` hay dùng `window`. Tất cả thư viện lõi ĐỀU PHẢI được lấy ra từ `ctx.libs`:

```javascript
// BẮT BUỘC Destructure các thư viện từ ctx.libs
const { React, antd, antdIcons } = ctx.libs;

// Lấy ra các React Hooks cần dùng
const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Lấy ra các Ant Design components cần dùng
const { Button, Card, Table, Space, Input, Form, Modal, message, Spin, Tag } = antd;

// Lấy ra các Antd Icons cần dùng (ví dụ: PlusOutlined, DeleteOutlined)
const { PlusOutlined, DeleteOutlined, EditOutlined, ReloadOutlined } = antdIcons;



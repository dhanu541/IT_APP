# Local Server Deployment

This project can run as one local server:

- Backend API from `backend/server.js`
- Frontend static files from `frontend/dist`

## 1. Build the frontend

```powershell
cd C:\Users\Dhanu123\Music\IT_APP\frontend
cmd /c npm run build
```

## 2. Start MongoDB

Make sure your local MongoDB service is running on:

```text
mongodb://localhost:27017/venue_management
```

## 3. Start the local server

```powershell
cd C:\Users\Dhanu123\Music\IT_APP\backend
node server.js
```

## 4. Open the app

On the same laptop:

```text
http://localhost:5000
```

On another device in the same Wi-Fi:

```text
http://YOUR-LAPTOP-IP:5000
```

Example:

```text
http://192.168.1.10:5000
```

## Notes

- If the app does not open from another device, allow port `5000` through Windows Firewall.
- Rebuild the frontend with `cmd /c npm run build` whenever you change frontend code.

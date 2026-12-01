# Übung 11 – Job-Chat

Aufgabenstellung und Beispiel-Dateien: [Übung 11](https://github.com/bkuehnis/-freelancer4uUebungen/blob/hs26/uebung11/uebung11.md).

Der angemeldete Benutzer sieht einen aufklappbaren Job-Chat im gemeinsamen Layout. Die Conversation-ID bleibt während der geöffneten Sitzung erhalten. Beim Benutzerwechsel wird die Komponente neu erstellt. Nachrichten werden als Text gerendert; KI-Ausgaben können kein HTML ausführen.

`POST /api/chat` im SvelteKit-Server validiert Anmeldung, Origin, Conversation-ID und Nachrichtenlänge. Nur das serverseitige Access-Token wird an den Backend-Endpunkt weitergegeben. Browser-Cookies werden nicht an das Backend weitergeleitet. Fehler werden ohne interne Details angezeigt. Der Backend-Chat erlaubt die Job-Erstellung nur für Admins.

Das bereitgestellte `JobChat.svelte` wurde an die vorhandene Gestaltung ohne zusätzliche Bootstrap-Abhängigkeit angepasst. Zeitlimits, Ladezustand und Wiederherstellung der Nachricht bei Fehlern sind ergänzt. Die Serverroute basiert auf dem bereitgestellten Beispiel mit zusätzlicher Validierung und Fehlerbehandlung.

## Start und Voraussetzungen

Bestehende lokale `.env` mit Auth0-Werten und `API_BASE_URL=http://localhost:8080` beibehalten. Kein OpenAI-Schlüssel im Frontend nötig. Backend mit den KI-Einstellungen starten, dann im Frontend-Verzeichnis:

```powershell
npm.cmd install
npm.cmd run dev -- --port 5173 --strictPort
```

Für Azure zeigt `API_BASE_URL` auf das Backend-App-Service. Die Gateway- und MCP-Einrichtung ist in `EXERCISE11.md` des Backend-Branches beschrieben.

## Prüfung

```powershell
node --test tests/*.test.mjs
npm.cmd run check
npm.cmd run build
```

Die Tests prüfen insbesondere, dass anonyme und fremde Origin-Anfragen nicht weitergeleitet werden, nur erwartete Daten samt serverseitigem Token das Backend erreichen und Fehlermeldungen keine internen Details preisgeben.

Mit echten Konten noch prüfen: Chat öffnen, neue Jobs suchen, als Admin einen Job erstellen und danach in der Jobliste wiederfinden. Als Freelancer darf die Erstellung nicht möglich sein. Ein GitHub-Secret im Backend allein aktiviert die KI noch nicht lokal oder in Azure; die Laufzeitkonfiguration muss ebenfalls gesetzt sein.

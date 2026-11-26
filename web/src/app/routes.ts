import { createBrowserRouter } from "react-router";
import HomePage from "./components/HomePage";
import JoinGame from "./components/JoinGame";
import RoomPage from "./components/RoomPage";

export const router = createBrowserRouter([
  { path: "/", Component: HomePage },
  { path: "/join", Component: JoinGame },
  { path: "/room/:code", Component: RoomPage },
  { path: "*", Component: HomePage },
], { basename: import.meta.env.BASE_URL });

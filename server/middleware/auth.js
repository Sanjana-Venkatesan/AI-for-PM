import jwt from "jsonwebtoken";

export function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) {
      const err = new Error("Not signed in");
      err.status = 401;
      throw err;
    }
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (e) {
    if (e.status) return next(e);
    const err = new Error("Not signed in");
    err.status = 401;
    next(err);
  }
}

export function signUser(res, user) {
  const token = jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    secure: process.env.NODE_ENV === "production",
  });
}

module.exports = {
  apps: [
    {
      name: "teacher-classing-tool",
      script: "./dist-server/server/index.js",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env_production: {
        NODE_ENV: "production",
        HOST: "0.0.0.0",
        PORT: 3100,
      },
      time: true,
      error_file: "./logs/teacher-classing-error.log",
      out_file: "./logs/teacher-classing-out.log",
      merge_logs: true,
    },
  ],
};

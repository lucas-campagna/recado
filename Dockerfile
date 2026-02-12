# Use the official Node.js LTS image
FROM node:lts 

RUN apt update && apt upgrade -y
RUN apt install -y libgbm-dev  libasound2 libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgcc1 libgdk-pixbuf2.0-0 libglib2.0-0 libgtk-3-0 libnspr4 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 libxtst6 ca-certificates fonts-liberation libnss3 lsb-release xdg-utils wget


# Set the working directory inside the container
WORKDIR /app

# Copy application files
COPY package.json /app
VOLUME /app

# Install dependencies if you have a package.json
RUN npm install

# Command to run your application
CMD ["npm", "run", "start"]


# Tillora POS

A lightweight, customizable point-of-sale app built with plain HTML, CSS, and JavaScript.

## Run locally

Open `index.html` for the landing page, `pos.html` to use the POS, or `logs.html` to review activity.

## Publish and update

For the first deployment, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. GitHub requires this one-time setting to be enabled by a repository owner.

After that, the GitHub Actions workflow deploys the site whenever a commit is pushed to `main`. Edit the site files, then commit and push your changes to publish an update. You can also start a deployment manually from the repository's **Actions** tab.

After the first successful deployment, the site will be available at:

<https://flamingjustin.github.io/POS/>

Product details, product photos (resized to 512 pixels), store settings, completed sales, and product-change history are saved in the browser's local storage, so they stay in that browser and are not shared between devices. Activity history starts with this update; earlier sales and edits weren't recorded.

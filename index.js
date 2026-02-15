const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const _ = require('lodash');
const nodemailer = require('nodemailer');
const smtp = require('nodemailer-smtp-transport');

const CyclicDB = require('@cyclic.sh/dynamodb')
const db = CyclicDB(process.env.CYCLIC_DB_NAME || 'tame-mite-houndstoothCyclicDB')
const app = express()
const port = process.env.PORT || 3000

app.get('/', async (req, res) => {

    const webContent = await getBulletins();
    const $ = cheerio.load(webContent);

    const bulletins = $('.current')
        .map((index, element) => {
            return {
                text: $(element).find('a').text(),
                link: 'https://travel.state.gov' + $(element).find('a').attr('href'),
            }
        })
        .toArray();
    await save(bulletins);
    const result = await getAll();
    console.log(`result: ${JSON.stringify(result, null, 2)}`)
    const targetKey = process.env.TARGET_BULLETIN || 'July2024';
    const target = _.find(result, { key: targetKey });

    if (target) {
        await send(`${targetKey} is available ${JSON.stringify(target, null, 2)}`);
    }
    res.send(result)
});

const save = async (list) => {
    const bulletins = db.collection('bulletins')
    await Promise.all(list.map((bulletin) => {
        return bulletins.set(bulletin.text, {
            link: bulletin.link
        })
    }))
}

const getAll = async () => {
    const items = await db.collection('bulletins').list()
    console.log("in get", JSON.stringify(items, null, 2))
    const itemDetails = []
    for (const item of items.results) {
        const detail = await db.collection('bulletins').get(item.key)
        itemDetails.push(detail)
    }
    return itemDetails
}

const send = async (message) => {
    const username = process.env.SMTP_USERNAME
    const password = process.env.SMTP_PASSWORD
    const recipient = process.env.EMAIL_TO || username
    if (!username || !password) {
        throw new Error('SMTP_USERNAME and SMTP_PASSWORD must be set')
    }

    const transporter = nodemailer.createTransport(smtp({
        service: 'gmail',
        auth: {
            user: username,
            pass: password
        }
    }));

    const text = `Just saying hello. \n` + message + `\n\n- Your friend, ${username}\n`;

    const mailOptions = {
        from: username,
        to: recipient,
        subject: 'Visa Bulletin Notification',
        text
    };

    await transporter.sendMail(mailOptions);
}


const getBulletins = async () => {
    const { data } = await axios.get('https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html');
    return data;
}
app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})
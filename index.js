const axios = require('axios');
const cheerio = require('cheerio');
const _ = require('lodash');
const nodemailer = require('nodemailer');
const smtp = require('nodemailer-smtp-transport');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const ddbClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(ddbClient);
const TABLE_NAME = process.env.TABLE_NAME || 'visa-bulletins';

exports.handler = async (event) => {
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
    console.log(`result: ${JSON.stringify(result, null, 2)}`);

    const targetKey = process.env.TARGET_BULLETIN || 'July2024';
    const target = _.find(result, { key: targetKey });

    if (target) {
        await send(`${targetKey} is available ${JSON.stringify(target, null, 2)}`);
    }

    return {
        statusCode: 200,
        body: JSON.stringify(result, null, 2)
    };
};

const save = async (list) => {
    await Promise.all(list.map((bulletin) => {
        return docClient.send(new PutCommand({
            TableName: TABLE_NAME,
            Item: {
                key: bulletin.text,
                link: bulletin.link
            }
        }));
    }));
};

const getAll = async () => {
    const result = await docClient.send(new ScanCommand({
        TableName: TABLE_NAME
    }));
    return result.Items || [];
};

const send = async (message) => {
    const username = process.env.SMTP_USERNAME;
    const password = process.env.SMTP_PASSWORD;
    const recipient = process.env.EMAIL_TO || username;
    if (!username || !password) {
        throw new Error('SMTP_USERNAME and SMTP_PASSWORD must be set');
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
};

const getBulletins = async () => {
    const { data } = await axios.get('https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html');
    return data;
};
